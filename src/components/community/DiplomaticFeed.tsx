import React, { useEffect, useMemo, useState } from 'react';
import {
  Bookmark,
  Heart,
  MessageSquare,
  Pin,
  Search,
  Send,
  Smile,
  Trash2,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../../lib/firebase';
import {
  POST_CATEGORIES,
  type CommunityPost,
  type CustomEmote,
  type PostCategory,
  type PostComment,
  type PublicProfile,
  formatTimeAgo,
} from '../../types/asgard';
import { PIXEL_EMOTES, renderTextWithEmotes } from '../../utils/emotes';
import { playWoodTap } from '../../utils/sound';
import { Reveal } from '../Reveal';

interface DiplomaticFeedProps {
  user: User | null;
  profile: PublicProfile | null;
  isAdmin: boolean;
  posts: CommunityPost[];
  customEmotes: CustomEmote[];
  loading: boolean;
  onRequireAuth: () => void;
  onNotify: (message: string, tone?: 'info' | 'error') => void;
}

const BOOKMARKS_KEY = 'asgard_bookmarked_posts';

export const DiplomaticFeed: React.FC<DiplomaticFeedProps> = ({
  user,
  profile,
  isAdmin,
  posts,
  customEmotes,
  loading,
  onRequireAuth,
  onNotify,
}) => {
  const [filterCategory, setFilterCategory] = useState<'전체' | '북마크' | PostCategory>('전체');
  const [sortBy, setSortBy] = useState<'latest' | 'popular'>('latest');
  const [searchQuery, setSearchQuery] = useState('');

  // Composer state
  const [composerOpen, setComposerOpen] = useState(false);
  const [category, setCategory] = useState<PostCategory>('외교 선언');
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [showEmotes, setShowEmotes] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Selected post thread drawer
  const [activePostId, setActivePostId] = useState<string | null>(null);
  const [comments, setComments] = useState<PostComment[]>([]);
  const [commentsLoading, setCommentsLoading] = useState(false);
  const [commentText, setCommentText] = useState('');
  const [commentSubmitting, setCommentSubmitting] = useState(false);

  // Likes & bookmarks
  const [likedPostIds, setLikedPostIds] = useState<Record<string, boolean>>({});
  const [bookmarks, setBookmarks] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(BOOKMARKS_KEY);
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });

  const activePost = useMemo(
    () => posts.find((p) => p.id === activePostId) ?? null,
    [posts, activePostId]
  );

  // Load comment stream for active post
  useEffect(() => {
    if (!activePostId) {
      setComments([]);
      return;
    }
    setCommentsLoading(true);
    const path = `posts/${activePostId}/comments`;
    const q = query(collection(db, path), orderBy('createdAt', 'asc'), limit(80));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<PostComment, 'id'>),
        }));
        setComments(list);
        setCommentsLoading(false);
      },
      (error) => {
        setCommentsLoading(false);
        handleFirestoreError(error, OperationType.LIST, path);
      }
    );
    return unsub;
  }, [activePostId]);

  // Check if current user liked active post or visible posts on user change
  useEffect(() => {
    if (!user || posts.length === 0) {
      setLikedPostIds({});
      return;
    }
    let cancelled = false;
    const checkLikes = async () => {
      const next: Record<string, boolean> = {};
      await Promise.all(
        posts.slice(0, 25).map(async (p) => {
          try {
            const snap = await getDoc(doc(db, 'posts', p.id, 'likes', user.uid));
            if (snap.exists()) next[p.id] = true;
          } catch {
            // Ignore transient individual read failure
          }
        })
      );
      if (!cancelled) setLikedPostIds(next);
    };
    void checkLikes();
    return () => {
      cancelled = true;
    };
  }, [user, posts]);

  const filteredPosts = useMemo(() => {
    const keyword = searchQuery.trim().toLowerCase();
    const list = posts.filter((post) => {
      if (filterCategory === '북마크' && !bookmarks.includes(post.id)) return false;
      if (filterCategory !== '전체' && filterCategory !== '북마크' && post.category !== filterCategory) {
        return false;
      }
      if (!keyword) return true;
      return (
        post.title.toLowerCase().includes(keyword) ||
        post.content.toLowerCase().includes(keyword) ||
        post.authorName.toLowerCase().includes(keyword) ||
        post.authorNation.toLowerCase().includes(keyword)
      );
    });

    return [...list].sort((a, b) => {
      if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
      if (sortBy === 'popular') return b.likeCount - a.likeCount;
      const ta = a.createdAt?.toMillis() ?? 0;
      const tb = b.createdAt?.toMillis() ?? 0;
      return tb - ta;
    });
  }, [posts, filterCategory, bookmarks, searchQuery, sortBy]);

  const handleToggleBookmark = (postId: string) => {
    playWoodTap('click');
    setBookmarks((prev) => {
      const next = prev.includes(postId) ? prev.filter((id) => id !== postId) : [...prev, postId];
      try {
        localStorage.setItem(BOOKMARKS_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage error
      }
      return next;
    });
  };

  const handleCreatePost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onRequireAuth();
      return;
    }
    const cleanTitle = title.trim().slice(0, 80);
    const cleanContent = content.trim().slice(0, 1500);
    if (cleanTitle.length < 2) {
      onNotify('제목은 2자 이상 입력해 주세요.', 'error');
      return;
    }
    if (cleanContent.length < 5) {
      onNotify('본문은 5자 이상 입력해 주세요.', 'error');
      return;
    }

    const authorName = (profile?.displayName || user.displayName || 'ASGARD 유저').trim().slice(0, 16);
    if (authorName.length < 2) {
      onNotify('프로필 닉네임을 먼저 2자 이상 설정해 주세요.', 'error');
      return;
    }

    setSubmitting(true);
    try {
      await addDoc(collection(db, 'posts'), {
        authorUid: user.uid,
        authorName,
        authorNation: (profile?.nation || '무소속').slice(0, 32),
        authorTitle: (profile?.title || '').slice(0, 16),
        category,
        title: cleanTitle,
        content: cleanContent,
        likeCount: 0,
        commentCount: 0,
        pinned: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      playWoodTap('chime');
      setTitle('');
      setContent('');
      setShowEmotes(false);
      setComposerOpen(false);
      onNotify('외교 광장에 새 글이 등록되었습니다.');
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'posts');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleLike = async (post: CommunityPost) => {
    if (!user) {
      onRequireAuth();
      return;
    }
    playWoodTap('click');
    const isLiked = Boolean(likedPostIds[post.id]);
    const likeRef = doc(db, 'posts', post.id, 'likes', user.uid);
    const postRef = doc(db, 'posts', post.id);
    const batch = writeBatch(db);

    if (isLiked) {
      batch.delete(likeRef);
      batch.update(postRef, { likeCount: increment(-1) });
    } else {
      batch.set(likeRef, { uid: user.uid, createdAt: serverTimestamp() });
      batch.update(postRef, { likeCount: increment(1) });
    }

    setLikedPostIds((prev) => ({ ...prev, [post.id]: !isLiked }));
    try {
      await batch.commit();
    } catch (error) {
      setLikedPostIds((prev) => ({ ...prev, [post.id]: isLiked }));
      handleFirestoreError(error, OperationType.WRITE, `posts/${post.id}/likes/${user.uid}`);
    }
  };

  const handleTogglePin = async (post: CommunityPost) => {
    if (!isAdmin) return;
    playWoodTap('click');
    try {
      await updateDoc(doc(db, 'posts', post.id), {
        pinned: !post.pinned,
        updatedAt: serverTimestamp(),
      });
      onNotify(post.pinned ? '상단 고정을 해제했습니다.' : '광장 상단에 고정했습니다.');
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `posts/${post.id}`);
    }
  };

  const handleDeletePost = async (post: CommunityPost) => {
    if (!user || (post.authorUid !== user.uid && !isAdmin)) return;
    playWoodTap('click');
    try {
      await deleteDoc(doc(db, 'posts', post.id));
      if (activePostId === post.id) setActivePostId(null);
      onNotify('게시글을 삭제했습니다.');
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `posts/${post.id}`);
    }
  };

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onRequireAuth();
      return;
    }
    if (!activePost) return;
    const clean = commentText.trim().slice(0, 400);
    if (!clean) return;
    const authorName = (profile?.displayName || user.displayName || 'ASGARD 유저').trim().slice(0, 16);

    setCommentSubmitting(true);
    try {
      const batch = writeBatch(db);
      const commentRef = doc(collection(db, 'posts', activePost.id, 'comments'));
      batch.set(commentRef, {
        authorUid: user.uid,
        authorName,
        content: clean,
        createdAt: serverTimestamp(),
      });
      batch.update(doc(db, 'posts', activePost.id), {
        commentCount: increment(1),
      });
      await batch.commit();
      playWoodTap('chime');
      setCommentText('');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `posts/${activePost.id}/comments`);
    } finally {
      setCommentSubmitting(false);
    }
  };

  const handleDeleteComment = async (comment: PostComment) => {
    if (!user || !activePost || (comment.authorUid !== user.uid && !isAdmin)) return;
    playWoodTap('click');
    try {
      const batch = writeBatch(db);
      batch.delete(doc(db, 'posts', activePost.id, 'comments', comment.id));
      batch.update(doc(db, 'posts', activePost.id), {
        commentCount: increment(-1),
      });
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `posts/${activePost.id}/comments/${comment.id}`);
    }
  };

  return (
    <div className="space-y-6">
      {/* Plaza Editorial Header Banner */}
      <div className="relative overflow-hidden border border-slate-800 bg-[#0B111C]">
        <div className="absolute inset-0">
          <img
            src="/src/assets/images/asgard_plaza_banner_1796727192765.jpg"
            alt="ASGARD 외교 광장 회의실"
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover opacity-30"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#070B12] via-[#070B12]/85 to-[#070B12]/60" />
        </div>
        <div className="relative z-10 flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
          <div>
            <p className="text-xs font-medium text-sky-400">외교 광장 · 연대기</p>
            <h3 className="mt-1 text-xl font-bold text-white">
              국가 선언, 동맹 조약, 건축 연대기를 기록하세요
            </h3>
            <p className="mt-1 text-sm text-slate-300">
              {user
                ? `${profile?.displayName || user.displayName || '멤버'}님으로 로그인됨 · 마크다운 없이 깔끔한 이모티콘을 지원합니다.`
                : '글과 댓글은 로그인 없이도 열람할 수 있으며, 작성과 추천은 Google 로그인 후 이용할 수 있습니다.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              playWoodTap('click');
              if (!user) {
                onRequireAuth();
                return;
              }
              setComposerOpen((prev) => !prev);
            }}
            className="inline-flex items-center justify-center bg-sky-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-sky-500 whitespace-nowrap shrink-0"
          >
            {composerOpen ? '작성 창 닫기' : '+ 새 글 작성'}
          </button>
        </div>
      </div>

      {/* Post Composer */}
      {composerOpen && (
        <form
          onSubmit={handleCreatePost}
          className="border border-sky-500/40 bg-[#0E1522] p-5 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h4 className="text-base font-semibold text-white">새 연대기 / 외교 글 작성</h4>
            <div className="flex items-center gap-2">
              <label className="sr-only" htmlFor="postCategorySelect">
                게시판 분류
              </label>
              <select
                id="postCategorySelect"
                value={category}
                onChange={(e) => setCategory(e.target.value as PostCategory)}
                className="border border-slate-700 bg-[#070B12] px-3 py-1.5 text-xs font-medium text-slate-100"
              >
                {POST_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="sr-only" htmlFor="postTitleInput">
              글 제목
            </label>
            <input
              id="postTitleInput"
              type="text"
              maxLength={80}
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="제목을 입력하세요 (예: [북부 연맹] 신입 개척자 모집 및 상호 불가침 제안)"
              className="w-full border border-slate-700 bg-[#070B12] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500"
            />
          </div>

          <div>
            <label className="sr-only" htmlFor="postContentInput">
              본문 내용
            </label>
            <textarea
              id="postContentInput"
              rows={5}
              maxLength={1500}
              required
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="국가 소식, 조약 내용, 건축 이야기나 질문을 자유롭게 적어 주세요. (5자 이상)"
              className="w-full border border-slate-700 bg-[#070B12] px-3.5 py-2.5 text-sm leading-relaxed text-white placeholder:text-slate-500"
            />
          </div>

          {showEmotes && (
            <div className="flex flex-wrap gap-1.5 border border-slate-800 bg-[#070B12] p-2.5">
              {PIXEL_EMOTES.map((emote) => (
                <button
                  key={emote.token}
                  type="button"
                  onClick={() => {
                    playWoodTap('click');
                    setContent((prev) => `${prev}${prev && !prev.endsWith(' ') ? ' ' : ''}${emote.token} `);
                  }}
                  title={emote.label}
                  className="inline-flex items-center gap-1.5 border border-slate-800 bg-[#0E1522] px-2.5 py-1.5 text-xs text-slate-200 hover:border-sky-500/60"
                >
                  {emote.render()}
                  <span>{emote.label}</span>
                </button>
              ))}
              {customEmotes.map((emote) => (
                <button
                  key={emote.id}
                  type="button"
                  onClick={() => {
                    playWoodTap('click');
                    setContent((prev) => `${prev}${prev && !prev.endsWith(' ') ? ' ' : ''}${emote.token} `);
                  }}
                  title={`${emote.label} (${emote.token})`}
                  className="inline-flex items-center gap-1.5 border border-sky-900/50 bg-[#0E1522] px-2.5 py-1.5 text-xs text-slate-200 hover:border-sky-400"
                >
                  <img
                    src={emote.imageDataUrl}
                    alt={emote.label}
                    referrerPolicy="no-referrer"
                    className="h-4 w-4 object-contain"
                  />
                  <span>{emote.label}</span>
                </button>
              ))}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  playWoodTap('click');
                  setShowEmotes((prev) => !prev);
                }}
                className="inline-flex items-center gap-1.5 border border-slate-700 bg-[#070B12] px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-slate-500"
              >
                <Smile className="h-3.5 w-3.5" />
                픽셀 이모티콘
              </button>
              <span className="text-xs text-slate-400 tabular-nums">{content.length} / 1500</span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setComposerOpen(false)}
                className="border border-slate-700 px-3.5 py-2 text-xs font-medium text-slate-300 hover:text-white"
              >
                취소
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-1.5 bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-500 disabled:opacity-50"
              >
                <Send className="h-3.5 w-3.5" />
                {submitting ? '등록 중…' : '게시하기'}
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Filter & Search Toolbar */}
      <div className="flex flex-col gap-3 border-b border-slate-800 pb-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-1 bg-[#0E1522] p-1 border border-slate-800">
          {(['전체', ...POST_CATEGORIES, '북마크'] as const).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => {
                playWoodTap('click');
                setFilterCategory(cat);
              }}
              className={`px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                filterCategory === cat
                  ? 'bg-sky-600 text-white'
                  : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              {cat}
              {cat === '북마크' && bookmarks.length > 0 ? ` (${bookmarks.length})` : ''}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <div className="relative flex-1 sm:w-56">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="제목·작성자·국가 검색"
              className="w-full border border-slate-800 bg-[#0E1522] py-1.5 pl-8 pr-3 text-xs text-white placeholder:text-slate-500"
            />
          </div>

          <div className="flex items-center border border-slate-800 bg-[#0E1522] p-0.5">
            <button
              type="button"
              onClick={() => setSortBy('latest')}
              className={`px-2.5 py-1 text-xs font-medium ${
                sortBy === 'latest' ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              최신순
            </button>
            <button
              type="button"
              onClick={() => setSortBy('popular')}
              className={`px-2.5 py-1 text-xs font-medium ${
                sortBy === 'popular' ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              추천순
            </button>
          </div>
        </div>
      </div>

      {/* Main Split: Feed List + Active Thread Panel */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className={activePost ? 'lg:col-span-7' : 'lg:col-span-12'}>
          {loading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((n) => (
                <div
                  key={n}
                  className="h-28 animate-pulse border border-slate-800 bg-[#0E1522]"
                />
              ))}
            </div>
          ) : filteredPosts.length === 0 ? (
            <div className="border border-slate-800 bg-[#0E1522] px-6 py-12 text-center">
              <p className="text-sm font-medium text-slate-200">
                {searchQuery || filterCategory !== '전체'
                  ? '조건에 맞는 게시글이 없습니다.'
                  : '아직 등록된 연대기가 없습니다. 첫 번째 외교 선언을 남겨 보세요.'}
              </p>
              <button
                type="button"
                onClick={() => {
                  if (!user) {
                    onRequireAuth();
                    return;
                  }
                  setComposerOpen(true);
                }}
                className="mt-4 inline-flex items-center bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-500"
              >
                첫 게시글 작성하기
              </button>
            </div>
          ) : (
            <div className="divide-y divide-slate-800/80 border border-slate-800 bg-[#0B111C]">
              {filteredPosts.map((post) => {
                const isSelected = post.id === activePostId;
                const isLiked = Boolean(likedPostIds[post.id]);
                const isBookmarked = bookmarks.includes(post.id);
                const canDelete = Boolean(user && (post.authorUid === user.uid || isAdmin));

                return (
                  <article
                    key={post.id}
                    className={`p-5 transition-colors ${
                      isSelected ? 'bg-[#131C2E]' : 'hover:bg-[#0E1522]'
                    }`}
                  >
                    {/* Quiet unboxed metadata line */}
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
                      <div className="flex flex-wrap items-center gap-2">
                        {post.pinned && (
                          <span className="inline-flex items-center gap-1 font-semibold text-amber-400">
                            <Pin className="h-3 w-3" />
                            고정
                          </span>
                        )}
                        <span className="font-medium text-sky-400">{post.category}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-medium text-slate-200">{post.authorName}</span>
                        {post.authorNation && post.authorNation !== '무소속' && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{post.authorNation}</span>
                          </>
                        )}
                        {post.authorTitle && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-amber-300">{post.authorTitle}</span>
                          </>
                        )}
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">{formatTimeAgo(post.createdAt)}</span>
                      </div>

                      <div className="flex items-center gap-2">
                        {isAdmin && (
                          <button
                            type="button"
                            onClick={() => void handleTogglePin(post)}
                            title={post.pinned ? '고정 해제' : '상단 고정'}
                            className="text-slate-400 hover:text-amber-300"
                          >
                            <Pin className="h-3.5 w-3.5" />
                          </button>
                        )}
                        {canDelete && (
                          <button
                            type="button"
                            onClick={() => void handleDeletePost(post)}
                            title="게시글 삭제"
                            className="text-slate-400 hover:text-rose-400"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        playWoodTap('click');
                        setActivePostId(isSelected ? null : post.id);
                      }}
                      className="mt-2 block w-full text-left"
                    >
                      <h4 className="text-base font-semibold text-white hover:text-sky-300 transition-colors">
                        {post.title}
                      </h4>
                      <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-slate-300">
                        {renderTextWithEmotes(post.content, customEmotes)}
                      </p>
                    </button>

                    <div className="mt-4 flex flex-wrap items-center gap-4 text-xs text-slate-400">
                      <button
                        type="button"
                        onClick={() => void handleToggleLike(post)}
                        className={`inline-flex items-center gap-1.5 transition-colors tabular-nums ${
                          isLiked ? 'font-semibold text-rose-400' : 'hover:text-white'
                        }`}
                      >
                        <Heart className={`h-3.5 w-3.5 ${isLiked ? 'fill-current' : ''}`} />
                        추천 {post.likeCount}
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          playWoodTap('click');
                          setActivePostId(isSelected ? null : post.id);
                        }}
                        className="inline-flex items-center gap-1.5 hover:text-white tabular-nums"
                      >
                        <MessageSquare className="h-3.5 w-3.5" />
                        댓글 {post.commentCount}
                      </button>

                      <button
                        type="button"
                        onClick={() => handleToggleBookmark(post.id)}
                        className={`inline-flex items-center gap-1.5 transition-colors ${
                          isBookmarked ? 'font-semibold text-sky-400' : 'hover:text-white'
                        }`}
                      >
                        <Bookmark className={`h-3.5 w-3.5 ${isBookmarked ? 'fill-current' : ''}`} />
                        {isBookmarked ? '저장됨' : '북마크'}
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>

        {/* Active Post Thread Detail */}
        {activePost && (
          <aside className="lg:col-span-5 border border-slate-800 bg-[#0E1522] p-5 self-start lg:sticky lg:top-20">
            <div className="flex items-start justify-between gap-3 border-b border-slate-800 pb-4">
              <div>
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                  <span className="font-medium text-sky-400">{activePost.category}</span>
                  <span aria-hidden="true">·</span>
                  <span>{activePost.authorName}</span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">{formatTimeAgo(activePost.createdAt)}</span>
                </div>
                <h4 className="mt-1.5 text-lg font-bold text-white">{activePost.title}</h4>
              </div>
              <button
                type="button"
                onClick={() => setActivePostId(null)}
                aria-label="상세 패널 닫기"
                className="p-1 text-slate-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="py-4 text-sm leading-relaxed text-slate-200 whitespace-pre-wrap border-b border-slate-800">
              {renderTextWithEmotes(activePost.content, customEmotes)}
            </div>

            <div className="pt-4">
              <h5 className="text-xs font-semibold text-slate-300 tabular-nums">
                댓글 {comments.length}개
              </h5>

              <div className="mt-3 max-h-72 space-y-3 overflow-y-auto pr-1">
                {commentsLoading ? (
                  <p className="text-xs text-slate-400">댓글을 불러오는 중…</p>
                ) : comments.length === 0 ? (
                  <p className="text-xs text-slate-400">아직 댓글이 없습니다. 첫 의견을 남겨 보세요.</p>
                ) : (
                  comments.map((c) => (
                    <div key={c.id} className="border-b border-slate-800/70 pb-2.5 last:border-none">
                      <div className="flex items-center justify-between gap-2 text-xs text-slate-400">
                        <div className="flex items-center gap-2">
                          <span className="font-medium text-slate-200">{c.authorName}</span>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">{formatTimeAgo(c.createdAt)}</span>
                        </div>
                        {user && (c.authorUid === user.uid || isAdmin) && (
                          <button
                            type="button"
                            onClick={() => void handleDeleteComment(c)}
                            aria-label="댓글 삭제"
                            className="text-slate-500 hover:text-rose-400"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        )}
                      </div>
                      <p className="mt-1 text-sm text-slate-200">{renderTextWithEmotes(c.content, customEmotes)}</p>
                    </div>
                  ))
                )}
              </div>

              <form onSubmit={handleAddComment} className="mt-4 flex gap-2">
                <input
                  type="text"
                  maxLength={400}
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  placeholder={user ? '댓글을 입력하세요' : '로그인 후 댓글을 작성할 수 있습니다'}
                  className="flex-1 border border-slate-700 bg-[#070B12] px-3 py-2 text-xs text-white placeholder:text-slate-500"
                />
                <button
                  type="submit"
                  disabled={commentSubmitting}
                  className="bg-sky-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-sky-500 disabled:opacity-50 whitespace-nowrap shrink-0"
                >
                  등록
                </button>
              </form>
            </div>
          </aside>
        )}
      </div>
    </div>
  );
};
