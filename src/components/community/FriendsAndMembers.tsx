import React, { useEffect, useMemo, useState } from 'react';
import { Check, Search, UserCheck, UserMinus, UserPlus, X } from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../../lib/firebase';
import type { FriendRecord, FriendRequest, Nation, PublicProfile } from '../../types/asgard';
import { playWoodTap } from '../../utils/sound';

interface FriendsAndMembersProps {
  user: User | null;
  profile: PublicProfile | null;
  nations: Nation[];
  onRequireAuth: () => void;
  onNotify: (msg: string, tone?: 'info' | 'error') => void;
}

const ROLE_TAGS = ['개척자', '외교관', '건축가', '기사', '상인', '연대기 기록관'];

export const FriendsAndMembers: React.FC<FriendsAndMembersProps> = ({
  user,
  profile,
  nations,
  onRequireAuth,
  onNotify,
}) => {
  // Profile edit state
  const [displayName, setDisplayName] = useState(profile?.displayName || '');
  const [nation, setNation] = useState(profile?.nation || '무소속');
  const [roleTag, setRoleTag] = useState(profile?.roleTag || '개척자');
  const [bio, setBio] = useState(profile?.bio || '');
  const [savingProfile, setSavingProfile] = useState(false);

  // Members & Search
  const [members, setMembers] = useState<PublicProfile[]>([]);
  const [searchInput, setSearchInput] = useState('');
  const [loadingMembers, setLoadingMembers] = useState(false);

  // Friends & Requests
  const [friends, setFriends] = useState<FriendRecord[]>([]);
  const [incoming, setIncoming] = useState<FriendRequest[]>([]);
  const [outgoing, setOutgoing] = useState<FriendRequest[]>([]);

  useEffect(() => {
    if (profile) {
      setDisplayName(profile.displayName);
      setNation(profile.nation || '무소속');
      setRoleTag(profile.roleTag || '개척자');
      setBio(profile.bio || '');
    } else if (user) {
      const base = (user.displayName || 'ASGARD유저').replace(/\s+/g, '').slice(0, 16);
      setDisplayName(base.length >= 2 ? base : 'ASGARD유저');
    }
  }, [profile, user]);

  // Fetch member directory when signed in
  const loadDirectory = async () => {
    if (!user) return;
    setLoadingMembers(true);
    try {
      const snap = await getDocs(query(collection(db, 'publicProfiles'), limit(40)));
      const list = snap.docs.map((d) => d.data() as PublicProfile);
      setMembers(list);
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'publicProfiles');
    } finally {
      setLoadingMembers(false);
    }
  };

  useEffect(() => {
    if (!user) {
      setMembers([]);
      setFriends([]);
      setIncoming([]);
      setOutgoing([]);
      return;
    }

    void loadDirectory();

    const friendsPath = `users/${user.uid}/friends`;
    const unsubFriends = onSnapshot(
      query(collection(db, friendsPath), limit(50)),
      (snap) => {
        setFriends(snap.docs.map((d) => d.data() as FriendRecord));
      },
      (error) => handleFirestoreError(error, OperationType.LIST, friendsPath)
    );

    const unsubIncoming = onSnapshot(
      query(collection(db, 'friendRequests'), where('toUid', '==', user.uid), limit(30)),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<FriendRequest, 'id'>) }))
          .filter((r) => r.status === 'pending');
        setIncoming(list);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'friendRequests')
    );

    const unsubOutgoing = onSnapshot(
      query(collection(db, 'friendRequests'), where('fromUid', '==', user.uid), limit(30)),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<FriendRequest, 'id'>) }))
          .filter((r) => r.status === 'pending');
        setOutgoing(list);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'friendRequests')
    );

    return () => {
      unsubFriends();
      unsubIncoming();
      unsubOutgoing();
    };
  }, [user]);

  const filteredMembers = useMemo(() => {
    const q = searchInput.trim().toLowerCase();
    return members.filter((m) => {
      if (user && m.uid === user.uid) return false;
      if (!q) return true;
      return (
        m.displayName.toLowerCase().includes(q) ||
        m.nation.toLowerCase().includes(q) ||
        m.roleTag.toLowerCase().includes(q)
      );
    });
  }, [members, searchInput, user]);

  const friendUidSet = useMemo(() => new Set(friends.map((f) => f.friendUid)), [friends]);
  const outgoingUidSet = useMemo(() => new Set(outgoing.map((r) => r.toUid)), [outgoing]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onRequireAuth();
      return;
    }
    const cleanName = displayName.trim().slice(0, 16);
    if (cleanName.length < 2) {
      onNotify('닉네임은 2자 이상 16자 이하로 입력해 주세요.', 'error');
      return;
    }
    const cleanNation = nation.trim().slice(0, 32) || '무소속';
    const cleanRole = roleTag.trim().slice(0, 20) || '개척자';
    const cleanBio = bio.trim().slice(0, 200);

    setSavingProfile(true);
    try {
      const ref = doc(db, 'publicProfiles', user.uid);
      if (!profile) {
        await setDoc(ref, {
          uid: user.uid,
          displayName: cleanName,
          normalizedName: cleanName.toLowerCase(),
          nation: cleanNation,
          roleTag: cleanRole,
          bio: cleanBio,
          title: '',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        await updateDoc(ref, {
          displayName: cleanName,
          normalizedName: cleanName.toLowerCase(),
          nation: cleanNation,
          roleTag: cleanRole,
          bio: cleanBio,
          updatedAt: serverTimestamp(),
        });
      }
      playWoodTap('chime');
      onNotify('ASGARD 공개 프로필이 저장되었습니다.');
      await loadDirectory();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `publicProfiles/${user.uid}`);
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSendFriendRequest = async (target: PublicProfile) => {
    if (!user || !profile) {
      onNotify('먼저 프로필을 저장해 주세요.', 'error');
      return;
    }
    const reqId = `${user.uid}__${target.uid}`;
    playWoodTap('click');
    try {
      await setDoc(doc(db, 'friendRequests', reqId), {
        fromUid: user.uid,
        fromName: profile.displayName,
        toUid: target.uid,
        toName: target.displayName,
        status: 'pending',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      onNotify(`${target.displayName}님에게 친구 요청을 보냈습니다.`);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `friendRequests/${reqId}`);
    }
  };

  const handleAcceptRequest = async (req: FriendRequest) => {
    if (!user) return;
    const myName = profile?.displayName || user.displayName || 'ASGARD 유저';
    playWoodTap('chime');
    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'friendRequests', req.id), {
        status: 'accepted',
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'users', user.uid, 'friends', req.fromUid), {
        friendUid: req.fromUid,
        displayName: req.fromName,
        since: serverTimestamp(),
      });
      batch.set(doc(db, 'users', req.fromUid, 'friends', user.uid), {
        friendUid: user.uid,
        displayName: myName.slice(0, 16),
        since: serverTimestamp(),
      });
      await batch.commit();
      onNotify(`${req.fromName}님과 동맹 친구가 되었습니다.`);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `friendRequests/${req.id}`);
    }
  };

  const handleDeclineRequest = async (req: FriendRequest) => {
    playWoodTap('click');
    try {
      await updateDoc(doc(db, 'friendRequests', req.id), {
        status: 'declined',
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `friendRequests/${req.id}`);
    }
  };

  const handleCancelRequest = async (req: FriendRequest) => {
    playWoodTap('click');
    try {
      await deleteDoc(doc(db, 'friendRequests', req.id));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `friendRequests/${req.id}`);
    }
  };

  const handleRemoveFriend = async (friend: FriendRecord) => {
    if (!user) return;
    playWoodTap('click');
    try {
      await deleteDoc(doc(db, 'users', user.uid, 'friends', friend.friendUid));
      onNotify(`${friend.displayName}님을 친구 목록에서 삭제했습니다.`);
    } catch (error) {
      handleFirestoreError(
        error,
        OperationType.DELETE,
        `users/${user.uid}/friends/${friend.friendUid}`
      );
    }
  };

  if (!user) {
    return (
      <div className="border border-slate-800 bg-[#0B111C] px-6 py-12 text-center">
        <h3 className="text-lg font-semibold text-white">동맹·친구 네트워크</h3>
        <p className="mx-auto mt-2 max-w-md text-sm text-slate-300">
          Google 로그인 후 나만의 마인크래프트 닉네임과 소속 국가를 등록하고 다른 ASGARD 플레이어와 친구를 맺으세요.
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
      {/* Left: My Profile + Friends */}
      <div className="lg:col-span-5 space-y-6">
        <form onSubmit={handleSaveProfile} className="border border-slate-800 bg-[#0B111C] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-semibold text-white">내 ASGARD 프로필</h3>
              <p className="mt-0.5 text-xs text-slate-400">
                이메일은 공개되지 않으며 닉네임과 국가 정보만 표시됩니다.
              </p>
            </div>
            {profile?.title && (
              <span className="text-xs font-semibold text-amber-300">{profile.title}</span>
            )}
          </div>

          <div className="space-y-3">
            <label className="block text-xs font-medium text-slate-300">
              인게임 닉네임 (2~16자)
              <input
                type="text"
                minLength={2}
                maxLength={16}
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="mt-1 w-full border border-slate-700 bg-[#070B12] px-3 py-2 text-sm text-white"
              />
            </label>

            <div className="grid grid-cols-2 gap-3">
              <label className="block text-xs font-medium text-slate-300">
                소속 국가
                <select
                  value={nation}
                  onChange={(e) => setNation(e.target.value)}
                  className="mt-1 w-full border border-slate-700 bg-[#070B12] px-3 py-2 text-xs text-white"
                >
                  <option value="무소속">무소속</option>
                  {nations.map((n) => (
                    <option key={n.id} value={n.name}>
                      {n.name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block text-xs font-medium text-slate-300">
                활동 역할
                <select
                  value={roleTag}
                  onChange={(e) => setRoleTag(e.target.value)}
                  className="mt-1 w-full border border-slate-700 bg-[#070B12] px-3 py-2 text-xs text-white"
                >
                  {ROLE_TAGS.map((tag) => (
                    <option key={tag} value={tag}>
                      {tag}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <label className="block text-xs font-medium text-slate-300">
              한 줄 소개
              <input
                type="text"
                maxLength={200}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="외교 성향이나 주요 활동 분야를 적어 보세요"
                className="mt-1 w-full border border-slate-700 bg-[#070B12] px-3 py-2 text-xs text-white placeholder:text-slate-500"
              />
            </label>
          </div>

          <button
            type="submit"
            disabled={savingProfile}
            className="w-full bg-sky-600 py-2 text-xs font-semibold text-white hover:bg-sky-500 disabled:opacity-50"
          >
            {savingProfile ? '저장 중…' : profile ? '프로필 업데이트' : '프로필 등록 완료'}
          </button>
        </form>

        {/* Friends & Pending Requests */}
        <div className="border border-slate-800 bg-[#0B111C] p-5 space-y-5">
          <div>
            <h4 className="text-sm font-semibold text-white tabular-nums">
              받은 친구 요청 ({incoming.length})
            </h4>
            {incoming.length === 0 ? (
              <p className="mt-2 text-xs text-slate-400">새로운 친구 요청이 없습니다.</p>
            ) : (
              <ul className="mt-2.5 space-y-2">
                {incoming.map((req) => (
                  <li
                    key={req.id}
                    className="flex items-center justify-between gap-2 border border-slate-800 bg-[#0E1522] px-3 py-2"
                  >
                    <span className="text-xs font-medium text-white truncate">{req.fromName}</span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => void handleAcceptRequest(req)}
                        className="inline-flex items-center gap-1 bg-sky-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-sky-500"
                      >
                        <Check className="h-3 w-3" />
                        수락
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDeclineRequest(req)}
                        className="inline-flex items-center gap-1 border border-slate-700 px-2 py-1 text-[11px] text-slate-300 hover:text-white"
                      >
                        <X className="h-3 w-3" />
                        거절
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="border-t border-slate-800 pt-4">
            <h4 className="text-sm font-semibold text-white tabular-nums">
              내 동맹 친구 ({friends.length})
            </h4>
            {friends.length === 0 ? (
              <p className="mt-2 text-xs text-slate-400">
                오른쪽 멤버 디렉토리에서 친구를 찾아 요청을 보내 보세요.
              </p>
            ) : (
              <ul className="mt-2.5 divide-y divide-slate-800/80 border border-slate-800 bg-[#0E1522]">
                {friends.map((f) => (
                  <li key={f.friendUid} className="flex items-center justify-between gap-2 px-3 py-2.5">
                    <span className="text-xs font-medium text-slate-100">{f.displayName}</span>
                    <button
                      type="button"
                      onClick={() => void handleRemoveFriend(f)}
                      title="친구 삭제"
                      className="text-slate-400 hover:text-rose-400"
                    >
                      <UserMinus className="h-3.5 w-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {outgoing.length > 0 && (
            <div className="border-t border-slate-800 pt-4">
              <h4 className="text-xs font-semibold text-slate-300 tabular-nums">
                보낸 요청 ({outgoing.length})
              </h4>
              <ul className="mt-2 space-y-1.5">
                {outgoing.map((req) => (
                  <li
                    key={req.id}
                    className="flex items-center justify-between text-xs text-slate-400"
                  >
                    <span>{req.toName} (대기 중)</span>
                    <button
                      type="button"
                      onClick={() => void handleCancelRequest(req)}
                      className="text-slate-400 hover:text-white"
                    >
                      취소
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>

      {/* Right: Member Directory & Search */}
      <div className="lg:col-span-7 border border-slate-800 bg-[#0B111C] p-5">
        <div className="flex flex-col gap-3 border-b border-slate-800 pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="text-base font-semibold text-white">ASGARD 멤버 디렉토리</h3>
            <p className="mt-0.5 text-xs text-slate-400 tabular-nums">
              등록된 멤버 {members.length}명
            </p>
          </div>
          <div className="relative sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="닉네임·국가·역할 검색"
              className="w-full border border-slate-700 bg-[#070B12] py-2 pl-8 pr-3 text-xs text-white placeholder:text-slate-500"
            />
          </div>
        </div>

        <div className="mt-4">
          {loadingMembers ? (
            <p className="text-xs text-slate-400">멤버 목록을 불러오는 중…</p>
          ) : filteredMembers.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-400">
              검색 조건에 맞는 다른 멤버가 아직 없습니다.
            </p>
          ) : (
            <div className="divide-y divide-slate-800/80 border border-slate-800 bg-[#0E1522]">
              {filteredMembers.map((member) => {
                const isFriend = friendUidSet.has(member.uid);
                const isPending = outgoingUidSet.has(member.uid);
                return (
                  <div
                    key={member.uid}
                    className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <strong className="text-sm font-semibold text-white">
                          {member.displayName}
                        </strong>
                        <span className="text-slate-500">·</span>
                        <span className="text-sky-400">{member.nation || '무소속'}</span>
                        <span className="text-slate-500">·</span>
                        <span className="text-slate-300">{member.roleTag || '개척자'}</span>
                        {member.title && (
                          <>
                            <span className="text-slate-500">·</span>
                            <span className="font-semibold text-amber-300">{member.title}</span>
                          </>
                        )}
                      </div>
                      {member.bio && (
                        <p className="mt-1 text-xs text-slate-400 line-clamp-1">{member.bio}</p>
                      )}
                    </div>

                    <div className="shrink-0">
                      {isFriend ? (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-400">
                          <UserCheck className="h-3.5 w-3.5" />
                          동맹 친구
                        </span>
                      ) : isPending ? (
                        <span className="text-xs text-slate-400">요청 전송됨</span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => void handleSendFriendRequest(member)}
                          className="inline-flex items-center gap-1.5 border border-slate-700 bg-[#070B12] px-3 py-1.5 text-xs font-medium text-slate-100 hover:border-sky-500/60 hover:text-white"
                        >
                          <UserPlus className="h-3.5 w-3.5" />
                          친구 요청
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
