import { useEffect, useState, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Plus, MessageCircle, Send, X, Image as ImageIcon, ChevronDown, ChevronUp } from 'lucide-react'
import AnimatedSection from '../components/ui/AnimatedSection'
import GlassCard from '../components/ui/GlassCard'
import Button from '../components/ui/Button'
import { supabase, uploadImage } from '../lib/supabase'
import type { CommunityPost, PostComment } from '../types'
import toast from 'react-hot-toast'

const authorTypes = [
  { value: 'new_client', label: 'New Client', desc: "First time here" },
  { value: 'existing_client', label: 'Existing Client', desc: "We've worked together" },
  { value: 'anonymous', label: 'Anonymous', desc: "Just browsing" },
]

const suggestedTags = ['Hardware', 'PCB', 'RPA', 'Python', 'Automation', 'Industry', 'Web App', 'Question', 'Feedback', 'Idea']

function timeAgo(date: string) {
  const diff = Date.now() - new Date(date).getTime()
  const mins = Math.floor(diff / 60000)
  if (mins < 1) return 'just now'
  if (mins < 60) return `${mins}m ago`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24) return `${hrs}h ago`
  return `${Math.floor(hrs / 24)}d ago`
}

function PostCard({ post }: { post: CommunityPost }) {
  const [expanded, setExpanded] = useState(false)
  const [comments, setComments] = useState<PostComment[]>([])
  const [commentText, setCommentText] = useState('')
  const [commenterName, setCommenterName] = useState('')
  const [loadingComments, setLoadingComments] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  async function loadComments() {
    setLoadingComments(true)
    const { data } = await supabase
      .from('post_comments')
      .select('*')
      .eq('post_id', post.id)
      .order('created_at', { ascending: true })
    if (data) setComments(data)
    setLoadingComments(false)
  }

  function toggleExpand() {
    if (!expanded) loadComments()
    setExpanded(!expanded)
  }

  async function submitComment() {
    if (!commentText.trim() || !commenterName.trim()) {
      toast.error('Please enter your name and comment.')
      return
    }
    setSubmitting(true)
    const { error } = await supabase.from('post_comments').insert({
      post_id: post.id,
      author_name: commenterName,
      is_team: false,
      content: commentText,
    })
    setSubmitting(false)
    if (error) {
      toast.error('Failed to post comment.')
    } else {
      setCommentText('')
      loadComments()
      toast.success('Comment posted!')
    }
  }

  return (
    <GlassCard className="p-6">
      <div className="flex items-start justify-between gap-4 mb-3">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-full bg-accent-cyan/10 border border-accent-cyan/20 flex items-center justify-center text-sm font-bold text-accent-cyan">
            {post.author_name[0].toUpperCase()}
          </div>
          <div>
            <p className="text-sm font-semibold text-slate-900">{post.author_name}</p>
            <p className="text-xs text-slate-500">{timeAgo(post.created_at)}</p>
          </div>
        </div>
        <span className="tag text-xs capitalize shrink-0">
          {authorTypes.find((a) => a.value === post.author_type)?.label || post.author_type}
        </span>
      </div>

      <h3 className="font-display font-semibold text-slate-900 mb-2">{post.title}</h3>
      <p className="text-sm text-slate-600 leading-relaxed mb-4 whitespace-pre-wrap">{post.content}</p>

      {post.images && post.images.length > 0 && (
        <div className="flex gap-2 mb-4 overflow-x-auto pb-1">
          {post.images.map((img) => (
            <img
              key={img.id}
              src={img.image_url}
              alt=""
              className="h-28 w-auto rounded-lg object-cover border border-slate-100 shrink-0"
            />
          ))}
        </div>
      )}

      {post.tags && post.tags.length > 0 && (
        <div className="flex flex-wrap gap-1.5 mb-4">
          {post.tags.map((t) => (
            <span key={t} className="px-2 py-0.5 rounded-full bg-slate-100 text-xs text-slate-500 border border-slate-200">
              #{t}
            </span>
          ))}
        </div>
      )}

      <button
        onClick={toggleExpand}
        className="flex items-center gap-2 text-sm text-accent-cyan hover:text-slate-900 transition-colors"
      >
        <MessageCircle size={15} />
        {expanded ? 'Hide comments' : `Comments${post.comment_count ? ` (${post.comment_count})` : ''}`}
        {expanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
      </button>

      <AnimatePresence>
        {expanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.25 }}
            className="overflow-hidden"
          >
            <div className="mt-5 space-y-3 border-t border-slate-100 pt-4">
              {loadingComments ? (
                <div className="text-xs text-slate-500 py-2">Loading...</div>
              ) : comments.length === 0 ? (
                <div className="text-xs text-slate-500 py-2">No comments yet. Be the first!</div>
              ) : (
                comments.map((c) => (
                  <div key={c.id} className={`p-3 rounded-xl text-sm ${c.is_team ? 'bg-accent-cyan/5 border border-accent-cyan/10' : 'bg-slate-50'}`}>
                    <div className="flex items-center gap-2 mb-1">
                      <span className="font-semibold text-slate-900">{c.author_name}</span>
                      {c.is_team && <span className="tag text-[10px] px-1.5 py-0.5">Team</span>}
                      <span className="text-slate-500 text-xs ml-auto">{timeAgo(c.created_at)}</span>
                    </div>
                    <p className="text-slate-600">{c.content}</p>
                  </div>
                ))
              )}

              {/* Comment form */}
              <div className="pt-2 space-y-2">
                <input
                  className="input-field text-sm"
                  placeholder="Your name"
                  value={commenterName}
                  onChange={(e) => setCommenterName(e.target.value)}
                />
                <div className="flex gap-2">
                  <input
                    className="input-field text-sm flex-1"
                    placeholder="Write a comment..."
                    value={commentText}
                    onChange={(e) => setCommentText(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && submitComment()}
                  />
                  <Button onClick={submitComment} disabled={submitting} size="sm">
                    <Send size={14} />
                  </Button>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </GlassCard>
  )
}

export default function Community() {
  const [posts, setPosts] = useState<CommunityPost[]>([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)

  const [form, setForm] = useState({
    authorName: '',
    authorType: 'anonymous' as const,
    title: '',
    content: '',
    tags: [] as string[],
    images: [] as File[],
  })

  useEffect(() => {
    loadPosts()
  }, [])

  async function loadPosts() {
    setLoading(true)
    const { data } = await supabase
      .from('community_posts')
      .select('*, images:post_images(id, image_url)')
      .order('created_at', { ascending: false })
    if (data) setPosts(data as CommunityPost[])
    setLoading(false)
  }

  function toggleTag(tag: string) {
    setForm((f) => ({
      ...f,
      tags: f.tags.includes(tag) ? f.tags.filter((t) => t !== tag) : [...f.tags, tag],
    }))
  }

  async function submitPost() {
    if (!form.authorName.trim() || !form.title.trim() || !form.content.trim()) {
      toast.error('Please fill in all required fields.')
      return
    }
    setSubmitting(true)
    try {
      const { data: post, error } = await supabase
        .from('community_posts')
        .insert({
          author_name: form.authorName,
          author_type: form.authorType,
          title: form.title,
          content: form.content,
          tags: form.tags,
        })
        .select()
        .single()

      if (error || !post) throw error

      for (const file of form.images) {
        const path = `${post.id}/${Date.now()}_${file.name}`
        const url = await uploadImage('community', file, path)
        await supabase.from('post_images').insert({ post_id: post.id, image_url: url })
      }

      toast.success('Post shared! The community will see it now.')
      setShowForm(false)
      setForm({ authorName: '', authorType: 'anonymous', title: '', content: '', tags: [], images: [] })
      loadPosts()
    } catch {
      toast.error('Failed to post. Please try again.')
    }
    setSubmitting(false)
  }

  return (
    <div className="min-h-screen pt-24 pb-32 px-4">
      <div className="max-w-3xl mx-auto">
        {/* Header */}
        <AnimatedSection className="mb-12">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div>
              <span className="tag mb-3 inline-flex">Community</span>
              <h1 className="section-heading mb-2">Ask. Share. Get Answers.</h1>
              <p className="text-slate-500 text-sm">
                A space for clients, makers, and engineers to discuss problems, share projects, and get help.
              </p>
            </div>
            <Button onClick={() => setShowForm(true)} className="shrink-0">
              <Plus size={16} /> New Post
            </Button>
          </div>
        </AnimatedSection>

        {/* New Post Form */}
        <AnimatePresence>
          {showForm && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="mb-8 overflow-hidden"
            >
              <GlassCard className="p-6">
                <div className="flex items-center justify-between mb-5">
                  <h3 className="font-display font-semibold">Share something with the community</h3>
                  <button onClick={() => setShowForm(false)} className="text-slate-400 hover:text-slate-900 transition-colors">
                    <X size={18} />
                  </button>
                </div>

                <div className="space-y-4">
                  {/* Author type */}
                  <div>
                    <label className="text-xs text-slate-500 mb-2 block">You are...</label>
                    <div className="flex flex-wrap gap-2">
                      {authorTypes.map((a) => (
                        <button
                          key={a.value}
                          onClick={() => setForm((f) => ({ ...f, authorType: a.value as never }))}
                          className={`px-3 py-1.5 rounded-full text-xs font-bold border transition-all ${
                            form.authorType === a.value
                              ? 'bg-slate-800 text-white border-slate-800 shadow-sm'
                              : 'bg-white border-slate-200 text-slate-500 hover:border-slate-300'
                          }`}
                        >
                          {a.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="text-xs text-slate-500 mb-1.5 block font-medium">Your name *</label>
                    <input className="input-field" placeholder="Name or alias" value={form.authorName}
                      onChange={(e) => setForm((f) => ({ ...f, authorName: e.target.value }))} />
                  </div>

                  <div>
                    <label className="text-xs text-slate-500 mb-1.5 block font-medium">Title / Subject *</label>
                    <input className="input-field" placeholder="What's your question or topic?" value={form.title}
                      onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))} />
                  </div>

                  <div>
                    <label className="text-xs text-slate-500 mb-1.5 block font-medium">Details *</label>
                    <textarea className="textarea-field" rows={4}
                      placeholder="Describe your problem, share feedback, or ask a question..." value={form.content}
                      onChange={(e) => setForm((f) => ({ ...f, content: e.target.value }))} />
                  </div>

                  {/* Tags */}
                  <div>
                    <label className="text-xs text-slate-500 mb-2 block">Tags (optional)</label>
                    <div className="flex flex-wrap gap-2">
                      {suggestedTags.map((tag) => (
                        <button key={tag} onClick={() => toggleTag(tag)}
                          className={`px-3 py-1.5 rounded-full text-xs font-bold border transition-all ${
                            form.tags.includes(tag)
                              ? 'bg-slate-800 text-white border-slate-800 shadow-sm'
                              : 'bg-white border-slate-200 text-slate-500 hover:border-slate-300 hover:text-slate-900'
                          }`}
                        >
                          #{tag}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Images */}
                  <div>
                    <label className="text-xs text-slate-500 mb-2 block">Images (optional, max 4)</label>
                    <input ref={fileRef} type="file" accept="image/*" multiple className="hidden"
                      onChange={(e) => {
                        const files = Array.from(e.target.files || []).slice(0, 4)
                        setForm((f) => ({ ...f, images: files }))
                      }}
                    />
                      <button onClick={() => fileRef.current?.click()}
                        className="flex items-center gap-2 px-4 py-2.5 border border-dashed border-slate-200 rounded-xl text-sm text-slate-500 hover:border-accent-cyan/40 hover:text-slate-900 transition-all"
                      >
                      <ImageIcon size={16} />
                      {form.images.length > 0 ? `${form.images.length} image(s) selected` : 'Attach images'}
                    </button>
                    {form.images.length > 0 && (
                      <div className="flex gap-2 mt-2 overflow-x-auto">
                        {form.images.map((f, i) => (
                          <img key={i} src={URL.createObjectURL(f)} alt="" className="h-16 w-auto rounded-lg object-cover border border-slate-100" />
                        ))}
                      </div>
                    )}
                  </div>

                  <Button onClick={submitPost} fullWidth disabled={submitting}>
                    {submitting ? 'Posting...' : 'Share with Community'}
                    <Send size={15} />
                  </Button>
                </div>
              </GlassCard>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Posts */}
        {loading ? (
          <div className="space-y-4">
            {[1, 2, 3].map((i) => (
              <GlassCard key={i} className="p-6">
                <div className="flex gap-3 mb-4">
                  <div className="w-9 h-9 rounded-full bg-slate-100 animate-pulse" />
                  <div className="flex-1 space-y-2">
                    <div className="h-4 bg-slate-100 rounded animate-pulse w-32" />
                    <div className="h-3 bg-slate-50 rounded animate-pulse w-20" />
                  </div>
                </div>
                <div className="h-5 bg-slate-100 rounded animate-pulse mb-2" />
                <div className="h-4 bg-slate-50 rounded animate-pulse w-3/4" />
              </GlassCard>
            ))}
          </div>
        ) : posts.length === 0 ? (
          <div className="text-center py-20">
            <p className="text-slate-500 text-lg mb-3">Be the first to post here!</p>
            <p className="text-slate-500 text-sm mb-6">Ask a question, share feedback, or start a discussion.</p>
            <Button onClick={() => setShowForm(true)}><Plus size={16} /> New Post</Button>
          </div>
        ) : (
          <div className="space-y-4">
            {posts.map((post, i) => (
              <AnimatedSection key={post.id} delay={i * 0.05}>
                <PostCard post={post} />
              </AnimatedSection>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
