import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Hash, Plus, RefreshCw, Send, Smile, Trash2 } from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../../lib/firebase';
import type { ChatMessage, ChatRoom, CustomEmote, PublicProfile } from '../../types/asgard';
import { PIXEL_EMOTES, renderTextWithEmotes } from '../../utils/emotes';
import { playWoodTap } from '../../utils/sound';

interface LiveChatRoomsProps {
  user: User | null;
  profile: PublicProfile | null;
  isAdmin: boolean;
  customEmotes: CustomEmote[];
  onRequireAuth: () => void;
  onNotify: (msg: string, tone?: 'info' | 'error') => void;
}

export const LiveChatRooms: React.FC<LiveChatRoomsProps> = ({
  user,
  profile,
  isAdmin,
  customEmotes,
  onRequireAuth,
  onNotify,
}) => {
  const [rooms, setRooms] = useState<ChatRoom[]>([]);
  const [roomsLoading, setRoomsLoading] = useState(true);
  const [activeRoomId, setActiveRoomId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [messagesLoading, setMessagesLoading] = useState(false);

  // Brief refresh sweep animation state on room creation or switch
  const [refreshTick, setRefreshTick] = useState(0);
  const [isRefreshingPulse, setIsRefreshingPulse] = useState(false);

  // Create room form
  const [newRoomName, setNewRoomName] = useState('');
  const [newRoomTopic, setNewRoomTopic] = useState('');
  const [creatingRoom, setCreatingRoom] = useState(false);

  // Message composer
  const [messageText, setMessageText] = useState('');
  const [showEmotes, setShowEmotes] = useState(false);
  const [sending, setSending] = useState(false);
  const logEndRef = useRef<HTMLDivElement | null>(null);

  const triggerShortRefresh = () => {
    setRefreshTick((t) => t + 1);
    setIsRefreshingPulse(true);
    window.setTimeout(() => setIsRefreshingPulse(false), 320);
  };

  // Subscribe to public chat rooms
  useEffect(() => {
    const q = query(
      collection(db, 'chatRooms'),
      where('visibility', '==', 'public'),
      limit(30)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<ChatRoom, 'id'>) }))
          .sort((a, b) => (b.createdAt?.toMillis() ?? 0) - (a.createdAt?.toMillis() ?? 0));
        setRooms(list);
        setRoomsLoading(false);
        setActiveRoomId((prev) => {
          if (prev && list.some((r) => r.id === prev)) return prev;
          return list[0]?.id ?? null;
        });
      },
      (error) => {
        setRoomsLoading(false);
        handleFirestoreError(error, OperationType.LIST, 'chatRooms');
      }
    );
    return unsub;
  }, []);

  const activeRoom = useMemo(
    () => rooms.find((r) => r.id === activeRoomId) ?? null,
    [rooms, activeRoomId]
  );

  // Subscribe to messages of active room
  useEffect(() => {
    if (!activeRoomId) {
      setMessages([]);
      return;
    }
    setMessagesLoading(true);
    const path = `chatRooms/${activeRoomId}/messages`;
    const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(60));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<ChatMessage, 'id'>) }))
          .reverse();
        setMessages(list);
        setMessagesLoading(false);
      },
      (error) => {
        setMessagesLoading(false);
        handleFirestoreError(error, OperationType.LIST, path);
      }
    );
    return unsub;
  }, [activeRoomId]);

  useEffect(() => {
    logEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [messages.length]);

  const handleCreateRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onRequireAuth();
      return;
    }
    const cleanName = newRoomName.trim().slice(0, 24);
    const cleanTopic = newRoomTopic.trim().slice(0, 60);
    if (cleanName.length < 2) {
      onNotify('채팅방 이름은 2자 이상 입력해 주세요.', 'error');
      return;
    }
    const createdByName = (profile?.displayName || user.displayName || 'ASGARD 유저')
      .trim()
      .slice(0, 16);

    setCreatingRoom(true);
    try {
      const ref = await addDoc(collection(db, 'chatRooms'), {
        name: cleanName,
        topic: cleanTopic || '자유로운 외교 및 대화 채널',
        createdBy: user.uid,
        createdByName,
        visibility: 'public',
        createdAt: serverTimestamp(),
      });
      playWoodTap('chime');
      setNewRoomName('');
      setNewRoomTopic('');
      setActiveRoomId(ref.id);
      triggerShortRefresh();
      onNotify(`"${cleanName}" 채널을 열었습니다.`);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'chatRooms');
    } finally {
      setCreatingRoom(false);
    }
  };

  const handleBootstrapDefaultRoom = async () => {
    if (!user) {
      onRequireAuth();
      return;
    }
    const createdByName = (profile?.displayName || user.displayName || 'ASGARD 유저')
      .trim()
      .slice(0, 16);
    setCreatingRoom(true);
    try {
      const ref = await addDoc(collection(db, 'chatRooms'), {
        name: '자유 외교 광장',
        topic: '국가 건국·동맹 협상·유저 소통 메인 채널',
        createdBy: user.uid,
        createdByName,
        visibility: 'public',
        createdAt: serverTimestamp(),
      });
      playWoodTap('chime');
      setActiveRoomId(ref.id);
      triggerShortRefresh();
      onNotify('기본 외교 광장 채널이 열렸습니다.');
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'chatRooms');
    } finally {
      setCreatingRoom(false);
    }
  };

  const handleDeleteRoom = async (room: ChatRoom) => {
    if (!user || (room.createdBy !== user.uid && !isAdmin)) return;
    playWoodTap('click');
    try {
      await deleteDoc(doc(db, 'chatRooms', room.id));
      triggerShortRefresh();
      onNotify(`"${room.name}" 채널을 닫았습니다.`);
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `chatRooms/${room.id}`);
    }
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onRequireAuth();
      return;
    }
    if (!activeRoomId) return;
    const cleanText = messageText.trim().slice(0, 300);
    if (!cleanText) return;
    const senderName = (profile?.displayName || user.displayName || 'ASGARD 유저')
      .trim()
      .slice(0, 16);

    setSending(true);
    try {
      await addDoc(collection(db, 'chatRooms', activeRoomId, 'messages'), {
        authorUid: user.uid,
        name: senderName,
        text: cleanText,
        createdAt: serverTimestamp(),
      });
      playWoodTap('click');
      setMessageText('');
      setShowEmotes(false);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `chatRooms/${activeRoomId}/messages`);
    } finally {
      setSending(false);
    }
  };

  const handleDeleteMessage = async (msgId: string) => {
    if (!activeRoomId) return;
    playWoodTap('click');
    try {
      await deleteDoc(doc(db, 'chatRooms', activeRoomId, 'messages', msgId));
    } catch (error) {
      handleFirestoreError(
        error,
        OperationType.DELETE,
        `chatRooms/${activeRoomId}/messages/${msgId}`
      );
    }
  };

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
      {/* Channel Sidebar */}
      <aside className="lg:col-span-4 border border-slate-800 bg-[#0B111C] p-4 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold text-white">공개 외교 채널</h3>
            <p className="mt-1 text-xs text-slate-400">
              채널을 새로 만들면 짧은 새로고침 효과와 함께 즉시 열립니다.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              playWoodTap('click');
              triggerShortRefresh();
            }}
            title="채널 화면 새로고침"
            className="border border-slate-800 p-1.5 text-slate-400 hover:border-slate-600 hover:text-white"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isRefreshingPulse ? 'animate-spin text-sky-400' : ''}`} />
          </button>
        </div>

        <form onSubmit={handleCreateRoom} className="space-y-2 border-b border-slate-800 pb-4">
          <input
            type="text"
            maxLength={24}
            required
            value={newRoomName}
            onChange={(e) => setNewRoomName(e.target.value)}
            placeholder="새 채널 이름 (2~24자)"
            className="w-full border border-slate-700 bg-[#070B12] px-3 py-2 text-xs text-white placeholder:text-slate-500"
          />
          <div className="flex gap-2">
            <input
              type="text"
              maxLength={60}
              value={newRoomTopic}
              onChange={(e) => setNewRoomTopic(e.target.value)}
              placeholder="채널 주제 (선택)"
              className="flex-1 border border-slate-700 bg-[#070B12] px-3 py-2 text-xs text-white placeholder:text-slate-500"
            />
            <button
              type="submit"
              disabled={creatingRoom}
              className="inline-flex items-center gap-1 bg-sky-600 px-3 py-2 text-xs font-semibold text-white hover:bg-sky-500 disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <Plus className="h-3.5 w-3.5" />
              개설
            </button>
          </div>
        </form>

        <div key={refreshTick} className="chat-refresh-sweep space-y-1.5 max-h-80 overflow-y-auto">
          {roomsLoading ? (
            <p className="text-xs text-slate-400">채널 목록 불러오는 중…</p>
          ) : rooms.length === 0 ? (
            <div className="py-4 text-center space-y-3">
              <p className="text-xs text-slate-400">열려 있는 공개 채널이 없습니다.</p>
              <button
                type="button"
                onClick={() => void handleBootstrapDefaultRoom()}
                className="bg-sky-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-sky-500"
              >
                기본 외교 광장 열기
              </button>
            </div>
          ) : (
            rooms.map((room) => {
              const selected = room.id === activeRoomId;
              const canDelete = Boolean(user && (room.createdBy === user.uid || isAdmin));
              return (
                <div
                  key={room.id}
                  className={`flex items-center justify-between gap-2 border px-3 py-2.5 transition-colors ${
                    selected
                      ? 'border-sky-500/60 bg-[#131C2E] text-white'
                      : 'border-slate-800/80 bg-[#0E1522] text-slate-300 hover:border-slate-700'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      playWoodTap('click');
                      setActiveRoomId(room.id);
                      triggerShortRefresh();
                    }}
                    className="min-w-0 flex-1 text-left"
                  >
                    <div className="flex items-center gap-1.5 text-xs font-semibold truncate">
                      <Hash className="h-3.5 w-3.5 text-sky-400 shrink-0" />
                      <span className="truncate">{room.name}</span>
                    </div>
                    <p className="mt-0.5 truncate text-[11px] text-slate-400">{room.topic}</p>
                  </button>
                  {canDelete && (
                    <button
                      type="button"
                      onClick={() => void handleDeleteRoom(room)}
                      aria-label={`${room.name} 채널 삭제`}
                      className="p-1 text-slate-500 hover:text-rose-400 shrink-0"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              );
            })
          )}
        </div>
      </aside>

      {/* Active Chat Stream with short refresh transition */}
      <div
        key={`stream-${activeRoomId}-${refreshTick}`}
        className="chat-refresh-sweep lg:col-span-8 flex flex-col border border-slate-800 bg-[#0B111C] min-h-[460px]"
      >
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-3.5">
          <div className="min-w-0">
            <h4 className="flex items-center gap-1.5 text-sm font-semibold text-white truncate">
              <Hash className="h-4 w-4 text-sky-400 shrink-0" />
              {activeRoom ? activeRoom.name : '채널을 선택해 주세요'}
            </h4>
            {activeRoom && (
              <p className="mt-0.5 truncate text-xs text-slate-400">{activeRoom.topic}</p>
            )}
          </div>
          <span className="text-xs text-emerald-400 whitespace-nowrap shrink-0">
            {isRefreshingPulse ? '동기화 중…' : '실시간 동기화'}
          </span>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-3 max-h-[360px]">
          {!activeRoom ? (
            <p className="text-sm text-slate-400">왼쪽에서 채팅방을 선택하거나 새 채널을 열어 주세요.</p>
          ) : messagesLoading ? (
            <p className="text-xs text-slate-400">대화 내역을 불러오는 중…</p>
          ) : messages.length === 0 ? (
            <p className="text-sm text-slate-400">아직 대화가 없습니다. 첫 인사를 건네 보세요.</p>
          ) : (
            messages.map((msg) => {
              const canDelete = Boolean(user && (msg.authorUid === user.uid || isAdmin));
              return (
                <div key={msg.id} className="group flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 text-xs">
                      <button
                        type="button"
                        onClick={() => {
                          setMessageText((prev) => `@${msg.name} ${prev}`);
                        }}
                        className="font-semibold text-sky-300 hover:underline"
                        title="클릭하여 멘션"
                      >
                        {msg.name}
                      </button>
                      <span className="text-slate-500 tabular-nums">
                        {msg.createdAt
                          ? msg.createdAt.toDate().toLocaleTimeString('ko-KR', {
                              hour: '2-digit',
                              minute: '2-digit',
                            })
                          : '방금'}
                      </span>
                    </div>
                    <p className="mt-0.5 break-words text-sm text-slate-200">
                      {renderTextWithEmotes(msg.text, customEmotes)}
                    </p>
                  </div>
                  {canDelete && (
                    <button
                      type="button"
                      onClick={() => void handleDeleteMessage(msg.id)}
                      aria-label="메시지 삭제"
                      className="opacity-0 group-hover:opacity-100 focus:opacity-100 p-1 text-slate-500 hover:text-rose-400 transition-opacity"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              );
            })
          )}
          <div ref={logEndRef} />
        </div>

        {/* Emote Drawer (Built-in + Admin Custom Emotes) */}
        {showEmotes && (
          <div className="flex flex-wrap gap-1.5 border-t border-slate-800 bg-[#070B12] px-4 py-2.5">
            {PIXEL_EMOTES.map((emote) => (
              <button
                key={emote.token}
                type="button"
                onClick={() => {
                  playWoodTap('click');
                  setMessageText((prev) => `${prev}${prev && !prev.endsWith(' ') ? ' ' : ''}${emote.token} `);
                }}
                title={emote.label}
                className="inline-flex items-center gap-1 border border-slate-800 bg-[#0E1522] px-2 py-1 text-xs text-slate-200 hover:border-sky-500/60"
              >
                {emote.render()}
              </button>
            ))}
            {customEmotes.map((ce) => (
              <button
                key={ce.id}
                type="button"
                onClick={() => {
                  playWoodTap('click');
                  setMessageText((prev) => `${prev}${prev && !prev.endsWith(' ') ? ' ' : ''}${ce.token} `);
                }}
                title={`${ce.label} (${ce.token})`}
                className="inline-flex items-center gap-1 border border-sky-500/40 bg-[#0E1522] px-2 py-1 text-xs text-slate-200 hover:border-sky-400"
              >
                <img
                  src={ce.imageDataUrl}
                  alt={ce.label}
                  className="h-4 w-4 object-contain"
                  style={{ imageRendering: 'pixelated' }}
                />
              </button>
            ))}
          </div>
        )}

        <form onSubmit={handleSendMessage} className="flex items-center gap-2 border-t border-slate-800 p-3.5">
          <button
            type="button"
            onClick={() => {
              playWoodTap('click');
              setShowEmotes((prev) => !prev);
            }}
            aria-label="픽셀 이모티콘 열기"
            className="border border-slate-700 bg-[#0E1522] p-2 text-slate-300 hover:text-white"
          >
            <Smile className="h-4 w-4" />
          </button>
          <input
            type="text"
            maxLength={300}
            disabled={!activeRoom}
            value={messageText}
            onChange={(e) => setMessageText(e.target.value)}
            placeholder={
              user
                ? '외교 광장에 메시지를 보내세요 (닉네임 클릭 시 @멘션)'
                : 'Google 로그인 후 실시간 채팅에 참여할 수 있습니다'
            }
            className="flex-1 border border-slate-700 bg-[#070B12] px-3.5 py-2 text-sm text-white placeholder:text-slate-500 disabled:opacity-50"
          />
          <button
            type="submit"
            disabled={!activeRoom || sending}
            className="inline-flex items-center gap-1.5 bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-500 disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <Send className="h-3.5 w-3.5" />
            보내기
          </button>
        </form>
      </div>
    </div>
  );
};
