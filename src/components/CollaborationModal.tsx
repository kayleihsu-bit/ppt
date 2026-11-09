import React, { useState } from 'react';
import { Collaborator, SlideComment } from '../types/presentation';
import {
  Users,
  Share2,
  Copy,
  Check,
  MessageSquare,
  Send,
  Shield,
  X,
  ExternalLink,
} from 'lucide-react';

interface CollaborationModalProps {
  isOpen: boolean;
  onClose: () => void;
  collaborators: Collaborator[];
  comments: SlideComment[];
  currentSlideId: string;
  onAddComment: (content: string) => void;
  onResolveComment: (id: string) => void;
}

export const CollaborationModal: React.FC<CollaborationModalProps> = ({
  isOpen,
  onClose,
  collaborators,
  comments,
  currentSlideId,
  onAddComment,
  onResolveComment,
}) => {
  const [activeTab, setActiveTab] = useState<'share' | 'collaborators' | 'comments'>('share');
  const [copied, setCopied] = useState(false);
  const [accessLevel, setAccessLevel] = useState<'editor' | 'commenter' | 'viewer'>('editor');
  const [newCommentText, setNewCommentText] = useState('');

  if (!isOpen) return null;

  const shareUrl = window.location.href;

  const handleCopyLink = () => {
    navigator.clipboard.writeText(shareUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handlePostComment = () => {
    if (!newCommentText.trim()) return;
    onAddComment(newCommentText);
    setNewCommentText('');
  };

  const slideComments = comments.filter((c) => c.slideId === currentSlideId);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-in fade-in duration-200">
      <div className="relative w-full max-w-lg bg-slate-900 border border-slate-700/80 rounded-2xl shadow-2xl overflow-hidden flex flex-col">
        {/* Header with Navigation Tabs */}
        <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between bg-slate-900/90">
          <div className="flex items-center gap-1.5 bg-slate-950 p-1 rounded-xl border border-slate-800">
            <button
              onClick={() => setActiveTab('share')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all flex items-center gap-1.5 ${
                activeTab === 'share'
                  ? 'bg-sky-500/20 text-sky-300 border border-sky-500/40'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Share2 className="w-3.5 h-3.5" /> Share Link
            </button>
            <button
              onClick={() => setActiveTab('collaborators')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all flex items-center gap-1.5 ${
                activeTab === 'collaborators'
                  ? 'bg-sky-500/20 text-sky-300 border border-sky-500/40'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Users className="w-3.5 h-3.5" /> Live Team ({collaborators.length})
            </button>
            <button
              onClick={() => setActiveTab('comments')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all flex items-center gap-1.5 ${
                activeTab === 'comments'
                  ? 'bg-sky-500/20 text-sky-300 border border-sky-500/40'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <MessageSquare className="w-3.5 h-3.5" /> Comments ({slideComments.length})
            </button>
          </div>

          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-200 p-1 rounded-lg hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab 1: Share Link */}
        {activeTab === 'share' && (
          <div className="p-6 space-y-5">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold uppercase tracking-wider text-slate-300 font-mono">
                Presentation Access Permissions:
              </label>
              <div className="grid grid-cols-3 gap-2">
                {(['editor', 'commenter', 'viewer'] as const).map((lvl) => (
                  <button
                    key={lvl}
                    onClick={() => setAccessLevel(lvl)}
                    className={`p-3 rounded-xl border text-center transition-all capitalize text-xs font-medium ${
                      accessLevel === lvl
                        ? 'bg-sky-500/20 border-sky-500 text-sky-300 font-bold'
                        : 'bg-slate-800/60 border-slate-700 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    Can {lvl}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold uppercase tracking-wider text-slate-300 font-mono">
                Shareable Cloud Link:
              </label>
              <div className="flex items-center gap-2">
                <input
                  readOnly
                  type="text"
                  value={shareUrl}
                  className="flex-1 bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-xs text-slate-300 font-mono focus:outline-none"
                />
                <button
                  onClick={handleCopyLink}
                  className="px-4 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold flex items-center gap-1.5 transition-all shadow-md shrink-0"
                >
                  {copied ? <Check className="w-4 h-4 text-emerald-300" /> : <Copy className="w-4 h-4" />}
                  <span>{copied ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-slate-950/60 border border-slate-800 flex items-start gap-3">
              <Shield className="w-4 h-4 text-sky-400 mt-0.5 shrink-0" />
              <div className="text-xs text-slate-400 leading-relaxed">
                Cloud persistence active. Anyone with this link can view the high-resolution 3D slides and inspect scene depth layers synchronously.
              </div>
            </div>
          </div>
        )}

        {/* Tab 2: Live Teammate Presence */}
        {activeTab === 'collaborators' && (
          <div className="p-6 space-y-3 max-h-[60vh] overflow-y-auto">
            <p className="text-xs text-slate-400 mb-3">
              Teammates currently active on this presentation with real-time cursor sync:
            </p>
            {collaborators.map((c) => (
              <div
                key={c.id}
                className="p-3 rounded-xl bg-slate-950/60 border border-slate-800 flex items-center justify-between"
              >
                <div className="flex items-center gap-3">
                  <div
                    className="w-9 h-9 rounded-full flex items-center justify-center font-bold text-white text-xs shadow-md"
                    style={{ backgroundColor: c.avatarBg }}
                  >
                    {c.name
                      .split(' ')
                      .map((n) => n[0])
                      .join('')}
                  </div>
                  <div>
                    <div className="text-xs font-bold text-white flex items-center gap-2">
                      <span>{c.name}</span>
                      <span className="w-2 h-2 rounded-full bg-emerald-400" />
                    </div>
                    <div className="text-[11px] text-slate-400">{c.role}</div>
                  </div>
                </div>
                <div className="text-right">
                  <span className="px-2 py-0.5 rounded-full bg-slate-800 text-[10px] font-mono text-sky-400">
                    {c.status}
                  </span>
                  <div className="text-[10px] text-slate-500 font-mono mt-0.5">
                    Viewing Slide {c.activeSlideId ? 'active' : 'overview'}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Tab 3: Slide Comments */}
        {activeTab === 'comments' && (
          <div className="p-6 flex flex-col space-y-4 max-h-[60vh]">
            <div className="flex-1 overflow-y-auto space-y-3">
              {slideComments.length === 0 ? (
                <div className="text-center py-8 text-xs text-slate-500 font-mono">
                  No comments yet on this slide. Start the discussion below.
                </div>
              ) : (
                slideComments.map((comment) => (
                  <div
                    key={comment.id}
                    className="p-3.5 rounded-xl bg-slate-950/70 border border-slate-800 space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <div
                          className="w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold text-white"
                          style={{ backgroundColor: comment.avatarBg }}
                        >
                          {comment.author.slice(0, 2).toUpperCase()}
                        </div>
                        <span className="text-xs font-bold text-slate-200">
                          {comment.author}
                        </span>
                      </div>
                      <span className="text-[10px] font-mono text-slate-500">
                        {new Date(comment.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                    <p className="text-xs text-slate-300 leading-relaxed pl-8">
                      {comment.content}
                    </p>
                  </div>
                ))
              )}
            </div>

            {/* Comment Composer */}
            <div className="pt-2 border-t border-slate-800 flex items-center gap-2">
              <input
                type="text"
                value={newCommentText}
                onChange={(e) => setNewCommentText(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handlePostComment()}
                placeholder="Leave feedback on this slide..."
                className="flex-1 bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2 text-xs text-slate-200 focus:outline-none focus:border-sky-500"
              />
              <button
                onClick={handlePostComment}
                disabled={!newCommentText.trim()}
                className="p-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white disabled:opacity-40 transition-all shrink-0"
              >
                <Send className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* Footer */}
        <div className="px-6 py-3 bg-slate-900 border-t border-slate-800 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-1.5 text-xs font-medium text-slate-300 hover:text-white bg-slate-800 rounded-lg"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
