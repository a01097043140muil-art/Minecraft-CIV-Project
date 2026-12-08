import React, { useEffect, useRef, useState } from 'react';
import { Lock, Mic, MicOff, PhoneOff, Plus, Volume2 } from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../../lib/firebase';
import type { PublicProfile, VoiceMember, VoiceRoom, VoiceSignal } from '../../types/asgard';
import { playWoodTap } from '../../utils/sound';

interface VoiceLoungeProps {
  user: User | null;
  profile: PublicProfile | null;
  isAdmin: boolean;
  onRequireAuth: () => void;
  onNotify: (msg: string, tone?: 'info' | 'error') => void;
}

const RTC_CONFIG: RTCConfiguration = {
  iceServers: [{ urls: 'stun:stun.l.google.com:19302' }],
};

async function sha256Hex(value: string): Promise<string> {
  const encoded = new TextEncoder().encode(value);
  const digest = await window.crypto.subtle.digest('SHA-256', encoded);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export const VoiceLounge: React.FC<VoiceLoungeProps> = ({
  user,
  profile,
  isAdmin,
  onRequireAuth,
  onNotify,
}) => {
  const [rooms, setRooms] = useState<VoiceRoom[]>([]);
  const [activeRoom, setActiveRoom] = useState<VoiceRoom | null>(null);
  const [members, setMembers] = useState<VoiceMember[]>([]);
  const [muted, setMuted] = useState(false);
  const [micLevel, setMicLevel] = useState(0);

  // Create room
  const [roomName, setRoomName] = useState('');
  const [visibility, setVisibility] = useState<'public' | 'private'>('public');
  const [createdInviteCode, setCreatedInviteCode] = useState<string | null>(null);

  // Private room join prompt
  const [pendingPrivateRoom, setPendingPrivateRoom] = useState<VoiceRoom | null>(null);
  const [inviteCodeInput, setInviteCodeInput] = useState('');

  // Remote audio streams
  const [remoteStreams, setRemoteStreams] = useState<Record<string, MediaStream>>({});

  const localStreamRef = useRef<MediaStream | null>(null);
  const peersRef = useRef<Record<string, RTCPeerConnection>>({});
  const activeRoomRef = useRef<VoiceRoom | null>(null);
  const processedSignalsRef = useRef<Set<string>>(new Set());

  activeRoomRef.current = activeRoom;

  // Listen to voice rooms
  useEffect(() => {
    if (!user) {
      setRooms([]);
      return;
    }
    const unsub = onSnapshot(
      query(collection(db, 'voiceRooms'), limit(25)),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<VoiceRoom, 'id'>) }))
          .sort((a, b) => (b.createdAt?.toMillis() ?? 0) - (a.createdAt?.toMillis() ?? 0));
        setRooms(list);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'voiceRooms')
    );
    return unsub;
  }, [user]);

  // Mic level analyzer when active
  useEffect(() => {
    if (!activeRoom || !localStreamRef.current) {
      setMicLevel(0);
      return;
    }
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    const source = ctx.createMediaStreamSource(localStreamRef.current);
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 256;
    source.connect(analyser);
    const data = new Uint8Array(analyser.frequencyBinCount);

    const timer = window.setInterval(() => {
      if (muted) {
        setMicLevel(0);
        return;
      }
      analyser.getByteFrequencyData(data);
      let sum = 0;
      for (let i = 0; i < data.length; i += 1) sum += data[i];
      const avg = Math.min(100, Math.round((sum / data.length / 128) * 100));
      setMicLevel(avg);
    }, 120);

    return () => {
      window.clearInterval(timer);
      source.disconnect();
      void ctx.close();
    };
  }, [activeRoom, muted]);

  const sendSignal = async (
    toUid: string,
    roomId: string,
    type: 'offer' | 'answer' | 'ice',
    payloadObj: unknown
  ) => {
    if (!user) return;
    try {
      await addDoc(collection(db, 'voiceSignals'), {
        fromUid: user.uid,
        toUid,
        roomId,
        type,
        payload: JSON.stringify(payloadObj).slice(0, 8000),
        createdAt: serverTimestamp(),
      });
    } catch {
      // Ignore signaling transient error on disconnect
    }
  };

  const createPeerConnection = (targetUid: string, roomId: string): RTCPeerConnection => {
    const existing = peersRef.current[targetUid];
    if (existing) return existing;

    const pc = new RTCPeerConnection(RTC_CONFIG);
    peersRef.current[targetUid] = pc;

    if (localStreamRef.current) {
      for (const track of localStreamRef.current.getTracks()) {
        pc.addTrack(track, localStreamRef.current);
      }
    }

    pc.onicecandidate = (event) => {
      if (event.candidate) {
        void sendSignal(targetUid, roomId, 'ice', event.candidate.toJSON());
      }
    };

    pc.ontrack = (event) => {
      const [stream] = event.streams;
      if (stream) {
        setRemoteStreams((prev) => ({ ...prev, [targetUid]: stream }));
      }
    };

    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'failed' || pc.connectionState === 'closed') {
        setRemoteStreams((prev) => {
          const next = { ...prev };
          delete next[targetUid];
          return next;
        });
      }
    };

    return pc;
  };

  // Subscribe to members & incoming signals when in a room
  useEffect(() => {
    if (!user || !activeRoom) {
      setMembers([]);
      return;
    }

    const membersPath = `voiceRooms/${activeRoom.id}/members`;
    const unsubMembers = onSnapshot(
      query(collection(db, membersPath), limit(20)),
      (snap) => {
        const list = snap.docs.map((d) => d.data() as VoiceMember);
        setMembers(list);

        // Initiate WebRTC offer deterministically when my uid < peer uid
        list.forEach((member) => {
          if (member.uid === user.uid) return;
          if (!peersRef.current[member.uid] && user.uid < member.uid) {
            const pc = createPeerConnection(member.uid, activeRoom.id);
            void pc
              .createOffer()
              .then((offer) => pc.setLocalDescription(offer).then(() => offer))
              .then((offer) => sendSignal(member.uid, activeRoom.id, 'offer', offer));
          }
        });

        // Clean up peers who left
        const currentSet = new Set(list.map((m) => m.uid));
        for (const peerUid of Object.keys(peersRef.current)) {
          if (!currentSet.has(peerUid)) {
            peersRef.current[peerUid].close();
            delete peersRef.current[peerUid];
            setRemoteStreams((prev) => {
              const next = { ...prev };
              delete next[peerUid];
              return next;
            });
          }
        }
      },
      (error) => handleFirestoreError(error, OperationType.LIST, membersPath)
    );

    const unsubSignals = onSnapshot(
      query(collection(db, 'voiceSignals'), where('toUid', '==', user.uid), limit(50)),
      (snap) => {
        snap.docs.forEach((signalDoc) => {
          if (processedSignalsRef.current.has(signalDoc.id)) return;
          processedSignalsRef.current.add(signalDoc.id);

          const signal = { id: signalDoc.id, ...(signalDoc.data() as Omit<VoiceSignal, 'id'>) };
          if (signal.roomId !== activeRoom.id) return;

          const pc = createPeerConnection(signal.fromUid, activeRoom.id);
          try {
            const parsed = JSON.parse(signal.payload);
            if (signal.type === 'offer') {
              void pc
                .setRemoteDescription(new RTCSessionDescription(parsed))
                .then(() => pc.createAnswer())
                .then((ans) => pc.setLocalDescription(ans).then(() => ans))
                .then((ans) => sendSignal(signal.fromUid, activeRoom.id, 'answer', ans));
            } else if (signal.type === 'answer') {
              void pc.setRemoteDescription(new RTCSessionDescription(parsed));
            } else if (signal.type === 'ice') {
              void pc.addIceCandidate(new RTCIceCandidate(parsed));
            }
          } catch {
            // Ignore malformed candidate
          }

          void deleteDoc(doc(db, 'voiceSignals', signalDoc.id));
        });
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'voiceSignals')
    );

    return () => {
      unsubMembers();
      unsubSignals();
    };
  }, [user, activeRoom]);

  const leaveRoom = async () => {
    const room = activeRoomRef.current;
    for (const pc of Object.values(peersRef.current)) pc.close();
    peersRef.current = {};
    processedSignalsRef.current.clear();

    if (localStreamRef.current) {
      for (const track of localStreamRef.current.getTracks()) track.stop();
      localStreamRef.current = null;
    }

    setRemoteStreams({});
    setActiveRoom(null);
    setMuted(false);

    if (user && room) {
      try {
        await deleteDoc(doc(db, 'voiceRooms', room.id, 'members', user.uid));
      } catch {
        // Ignore if room already deleted
      }
    }
  };

  useEffect(() => {
    return () => {
      void leaveRoom();
    };
  }, []);

  const joinRoom = async (room: VoiceRoom, skipPrivacyCheck = false) => {
    if (!user) {
      onRequireAuth();
      return;
    }
    if (room.visibility === 'private' && !skipPrivacyCheck) {
      setPendingPrivateRoom(room);
      setInviteCodeInput('');
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia) {
      onNotify('이 브라우저는 마이크 음성 입력을 지원하지 않습니다 (HTTPS 환경 필요).', 'error');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (activeRoom) await leaveRoom();
      localStreamRef.current = stream;

      const myName = (profile?.displayName || user.displayName || 'ASGARD 유저').trim().slice(0, 16);
      await setDoc(doc(db, 'voiceRooms', room.id, 'members', user.uid), {
        uid: user.uid,
        displayName: myName,
        muted: false,
        joinedAt: serverTimestamp(),
      });

      playWoodTap('chime');
      setActiveRoom(room);
      setMuted(false);
      onNotify(`"${room.name}" 음성방에 입장했습니다.`);
    } catch {
      onNotify('마이크 권한이 거부되었거나 장치를 찾을 수 없습니다.', 'error');
    }
  };

  const handleVerifyInviteCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingPrivateRoom) return;
    const hash = await sha256Hex(inviteCodeInput.trim().toUpperCase());
    if (hash !== pendingPrivateRoom.accessCodeHash) {
      onNotify('초대 코드가 일치하지 않습니다.', 'error');
      return;
    }
    const target = pendingPrivateRoom;
    setPendingPrivateRoom(null);
    await joinRoom(target, true);
  };

  const handleCreateRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onRequireAuth();
      return;
    }
    const cleanName = roomName.trim().slice(0, 24);
    if (cleanName.length < 2) {
      onNotify('음성방 이름은 2자 이상 입력해 주세요.', 'error');
      return;
    }

    const myName = (profile?.displayName || user.displayName || 'ASGARD 유저').trim().slice(0, 16);
    let accessCodeHash = '';
    let generatedCode: string | null = null;
    if (visibility === 'private') {
      const rawCode = Math.random().toString(36).slice(2, 8).toUpperCase();
      generatedCode = rawCode;
      accessCodeHash = await sha256Hex(rawCode);
    }

    try {
      await addDoc(collection(db, 'voiceRooms'), {
        name: cleanName,
        createdBy: user.uid,
        createdByName: myName,
        visibility,
        accessCodeHash,
        createdAt: serverTimestamp(),
      });
      playWoodTap('chime');
      setRoomName('');
      setCreatedInviteCode(generatedCode);
      onNotify(`"${cleanName}" 음성방을 생성했습니다.`);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'voiceRooms');
    }
  };

  const handleToggleMute = async () => {
    if (!user || !activeRoom || !localStreamRef.current) return;
    const nextMuted = !muted;
    for (const track of localStreamRef.current.getAudioTracks()) {
      track.enabled = !nextMuted;
    }
    setMuted(nextMuted);
    playWoodTap('click');
    try {
      await updateDoc(doc(db, 'voiceRooms', activeRoom.id, 'members', user.uid), {
        muted: nextMuted,
      });
    } catch {
      // Ignore transient error
    }
  };

  const handleDeleteRoom = async (room: VoiceRoom) => {
    if (!user || (room.createdBy !== user.uid && !isAdmin)) return;
    playWoodTap('click');
    if (activeRoom?.id === room.id) await leaveRoom();
    try {
      await deleteDoc(doc(db, 'voiceRooms', room.id));
      onNotify(`"${room.name}" 음성방을 삭제했습니다.`);
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `voiceRooms/${room.id}`);
    }
  };

  if (!user) {
    return (
      <div className="border border-slate-800 bg-[#0B111C] px-6 py-12 text-center">
        <h3 className="text-lg font-semibold text-white">실시간 음성 라운지</h3>
        <p className="mx-auto mt-2 max-w-md text-sm text-slate-300">
          Google 로그인 후 작전 회의실이나 동맹 음성방을 만들어 동료들과 실시간 마이크로 대화할 수 있습니다.
        </p>
        <button
          type="button"
          onClick={() => {
            playWoodTap('chime');
            onRequireAuth();
          }}
          className="mt-5 inline-flex items-center bg-sky-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-sky-500"
        >
          Google 로그인으로 시작하기
        </button>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Create & Active Room Panel */}
      <div className="lg:col-span-5 space-y-5">
        <form onSubmit={handleCreateRoom} className="border border-slate-800 bg-[#0B111C] p-5 space-y-3">
          <h3 className="text-base font-semibold text-white">음성방 만들기</h3>
          <input
            type="text"
            maxLength={24}
            required
            value={roomName}
            onChange={(e) => setRoomName(e.target.value)}
            placeholder="예: 북부 연맹 작전실"
            className="w-full border border-slate-700 bg-[#070B12] px-3 py-2 text-sm text-white placeholder:text-slate-500"
          />
          <div className="flex gap-2">
            <select
              value={visibility}
              onChange={(e) => setVisibility(e.target.value as 'public' | 'private')}
              className="flex-1 border border-slate-700 bg-[#070B12] px-3 py-2 text-xs text-white"
            >
              <option value="public">공개 음성방</option>
              <option value="private">초대 코드 비밀방</option>
            </select>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-500 whitespace-nowrap shrink-0"
            >
              <Plus className="h-3.5 w-3.5" />
              방 생성
            </button>
          </div>
          {createdInviteCode && (
            <div className="border border-amber-500/40 bg-amber-950/30 p-3 text-xs text-amber-200">
              비밀방 초대 코드가 발급되었습니다:{' '}
              <strong className="font-mono text-white">{createdInviteCode}</strong>
            </div>
          )}
        </form>

        {/* Active Voice Controls */}
        <div className="border border-slate-800 bg-[#0B111C] p-5">
          {activeRoom ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <div>
                  <p className="text-xs text-emerald-400">음성 연결됨</p>
                  <h4 className="text-base font-semibold text-white">{activeRoom.name}</h4>
                </div>
                <Volume2 className="h-4 w-4 text-sky-400" />
              </div>

              {/* Mic Volume Meter */}
              <div>
                <div className="flex items-center justify-between text-xs text-slate-400">
                  <span>내 마이크 입력 레벨</span>
                  <span className="tabular-nums">{muted ? '음소거됨' : `${micLevel}%`}</span>
                </div>
                <div className="mt-1.5 h-2 w-full bg-slate-900 overflow-hidden">
                  <div
                    className="h-full bg-sky-500 transition-all duration-100"
                    style={{ width: `${muted ? 0 : micLevel}%` }}
                  />
                </div>
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => void handleToggleMute()}
                  className={`flex-1 inline-flex items-center justify-center gap-1.5 py-2 text-xs font-semibold border ${
                    muted
                      ? 'border-amber-500/50 bg-amber-950/30 text-amber-200'
                      : 'border-slate-700 bg-[#0E1522] text-white'
                  }`}
                >
                  {muted ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
                  {muted ? '마이크 켜기' : '마이크 끄기'}
                </button>
                <button
                  type="button"
                  onClick={() => void leaveRoom()}
                  className="inline-flex items-center justify-center gap-1.5 border border-rose-500/40 bg-rose-950/30 px-4 py-2 text-xs font-semibold text-rose-200 hover:bg-rose-900/40"
                >
                  <PhoneOff className="h-3.5 w-3.5" />
                  나가기
                </button>
              </div>

              <div className="border-t border-slate-800 pt-3">
                <p className="text-xs font-medium text-slate-300 tabular-nums">
                  참여자 ({members.length})
                </p>
                <ul className="mt-2 space-y-1.5">
                  {members.map((m) => (
                    <li
                      key={m.uid}
                      className="flex items-center justify-between text-xs text-slate-200"
                    >
                      <span>{m.displayName}</span>
                      <span className="text-slate-400">{m.muted ? '음소거' : '음성 활성'}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          ) : (
            <p className="text-xs leading-relaxed text-slate-400">
              오른쪽 목록에서 음성방에 입장하면 브라우저 WebRTC P2P 음성 대화가 시작됩니다.
              일부 방화벽·공유기 환경에서는 연결이 제한될 수 있습니다.
            </p>
          )}
        </div>
      </div>

      {/* Room Directory */}
      <div className="lg:col-span-7 border border-slate-800 bg-[#0B111C] p-5 space-y-4">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <h3 className="text-base font-semibold text-white">개설된 음성방</h3>
          <span className="text-xs text-slate-400 tabular-nums">{rooms.length}개 방</span>
        </div>

        {pendingPrivateRoom && (
          <form
            onSubmit={handleVerifyInviteCode}
            className="border border-sky-500/50 bg-[#0E1522] p-4 space-y-3"
          >
            <p className="text-xs font-medium text-white">
              "{pendingPrivateRoom.name}" 비밀방 초대 코드를 입력하세요
            </p>
            <div className="flex gap-2">
              <input
                type="text"
                required
                value={inviteCodeInput}
                onChange={(e) => setInviteCodeInput(e.target.value)}
                placeholder="6자리 초대 코드"
                className="flex-1 border border-slate-700 bg-[#070B12] px-3 py-1.5 font-mono text-xs text-white uppercase"
              />
              <button
                type="submit"
                className="bg-sky-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-sky-500"
              >
                입장
              </button>
              <button
                type="button"
                onClick={() => setPendingPrivateRoom(null)}
                className="border border-slate-700 px-3 py-1.5 text-xs text-slate-300"
              >
                취소
              </button>
            </div>
          </form>
        )}

        {rooms.length === 0 ? (
          <p className="py-10 text-center text-sm text-slate-400">
            아직 생성된 음성방이 없습니다. 왼쪽에서 첫 음성방을 만들어 보세요.
          </p>
        ) : (
          <div className="divide-y divide-slate-800/80 border border-slate-800 bg-[#0E1522]">
            {rooms.map((room) => {
              const isJoined = activeRoom?.id === room.id;
              const canDelete = room.createdBy === user.uid || isAdmin;
              return (
                <div
                  key={room.id}
                  className="flex flex-wrap items-center justify-between gap-3 p-4"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      {room.visibility === 'private' && (
                        <Lock className="h-3.5 w-3.5 text-amber-400" />
                      )}
                      <strong className="text-sm font-semibold text-white">{room.name}</strong>
                    </div>
                    <p className="mt-0.5 text-xs text-slate-400">
                      방장 {room.createdByName} · {room.visibility === 'private' ? '비밀방' : '공개방'}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    {!isJoined ? (
                      <button
                        type="button"
                        onClick={() => void joinRoom(room)}
                        className="bg-sky-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-sky-500"
                      >
                        입장하기
                      </button>
                    ) : (
                      <span className="text-xs font-semibold text-emerald-400">참여 중</span>
                    )}
                    {canDelete && (
                      <button
                        type="button"
                        onClick={() => void handleDeleteRoom(room)}
                        className="border border-slate-700 px-2.5 py-1.5 text-xs text-slate-300 hover:border-rose-500/60 hover:text-rose-300"
                      >
                        삭제
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Hidden Remote Audio Renderers */}
        <div className="sr-only" aria-hidden="true">
          {Object.entries(remoteStreams).map(([peerUid, stream]) => (
            <RemoteAudioElement key={peerUid} stream={stream} />
          ))}
        </div>
      </div>
    </div>
  );
};

const RemoteAudioElement: React.FC<{ stream: MediaStream }> = ({ stream }) => {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.srcObject = stream;
    }
  }, [stream]);
  return <audio ref={audioRef} autoPlay playsInline />;
};
