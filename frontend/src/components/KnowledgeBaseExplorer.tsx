import React, { useState, useEffect } from 'react';
import { 
  BookOpen, Search, PlusCircle, Sparkles, X 
} from 'lucide-react';
import type { KBArticle, RagCitation } from '../types';
import { api } from '../services/api';

export const KnowledgeBaseExplorer: React.FC = () => {
  const [articles, setArticles] = useState<KBArticle[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('ALL');
  const [searchResults, setSearchResults] = useState<RagCitation[] | null>(null);
  const [selectedArticle, setSelectedArticle] = useState<KBArticle | null>(null);
  const [isSearching, setIsSearching] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);

  // New Article Form state
  const [newTitle, setNewTitle] = useState('');
  const [newCategory, setNewCategory] = useState('NETWORK');
  const [newContent, setNewContent] = useState('');
  const [newTags, setNewTags] = useState('');

  const fetchArticles = async () => {
    try {
      const data = await api.getKnowledgeArticles();
      setArticles(data);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchArticles();
  }, []);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) {
      setSearchResults(null);
      return;
    }
    setIsSearching(true);
    try {
      const res = await api.searchKnowledge(searchQuery, selectedCategory);
      setSearchResults(res.results);
    } catch (err) {
      console.error(err);
    } finally {
      setIsSearching(false);
    }
  };

  const handleCreateArticle = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newContent.trim()) return;
    try {
      const tagsArray = newTags.split(',').map(t => t.trim()).filter(Boolean);
      await api.createKnowledgeArticle({
        title: newTitle,
        category: newCategory,
        content: newContent,
        tags: tagsArray,
      });
      setShowAddModal(false);
      setNewTitle('');
      setNewContent('');
      setNewTags('');
      fetchArticles();
    } catch (err: any) {
      alert(`Failed to add article: ${err.message}`);
    }
  };

  const categories = ['ALL', 'NETWORK', 'DATABASE', 'KUBERNETES', 'AUTHENTICATION', 'APPLICATION', 'INFRASTRUCTURE', 'SECURITY'];

  const filteredArticles = articles.filter(art => {
    const matchesCategory = selectedCategory === 'ALL' || art.category === selectedCategory;
    const matchesSearch = !searchQuery.trim() || 
      art.title.toLowerCase().includes(searchQuery.toLowerCase()) || 
      art.content.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCategory && matchesSearch;
  });

  return (
    <div className="space-y-6">
      
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-white flex items-center gap-2">
            <BookOpen className="h-5 w-5 text-indigo-400" />
            RAG Vector Knowledge Base & Runbook Store
          </h2>
          <p className="text-xs text-slate-400">
            Enterprise SOPs, historical incident post-mortems, and security guardrail policies indexed for semantic search.
          </p>
        </div>

        <button
          onClick={() => setShowAddModal(true)}
          className="flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 px-3.5 py-2 text-xs font-semibold text-white shadow-md shadow-indigo-500/20 hover:from-indigo-500 hover:to-blue-500 transition-all cursor-pointer"
        >
          <PlusCircle className="h-4 w-4" />
          <span>Add Runbook / SOP</span>
        </button>
      </div>

      {/* Search & Category Filter Bar */}
      <div className="space-y-3 bg-slate-900/60 p-4 rounded-2xl border border-slate-800">
        <form onSubmit={handleSearch} className="flex gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search via semantic vector similarity (e.g. 'how to fix 0x800B0109 TLS certificate handshake error')..."
              className="w-full rounded-xl border border-slate-800 bg-slate-950/80 pl-10 pr-4 py-2.5 text-xs text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={isSearching}
            className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500 transition-colors disabled:opacity-50 cursor-pointer flex items-center gap-1.5"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>Vector Search</span>
          </button>
        </form>

        {/* Category Pills */}
        <div className="flex flex-wrap gap-1.5 pt-1">
          {categories.map((cat) => (
            <button
              key={cat}
              onClick={() => {
                setSelectedCategory(cat);
                setSearchResults(null);
              }}
              className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-all ${
                selectedCategory === cat
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'border border-slate-800 bg-slate-950/60 text-slate-400 hover:text-slate-200 hover:bg-slate-800'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Search Results Display (if Vector Search is active) */}
      {searchResults !== null && (
        <div className="rounded-2xl border border-indigo-500/40 bg-indigo-950/10 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-indigo-300 flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-indigo-400" />
              Vector Similarity Search Results ({searchResults.length} citations)
            </h3>
            <button
              onClick={() => setSearchResults(null)}
              className="text-xs text-slate-400 hover:text-slate-200"
            >
              Clear Search
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {searchResults.map((res, i) => (
              <div key={i} className="rounded-xl border border-slate-800 bg-slate-900/90 p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-indigo-400">{res.id}</span>
                  <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-indigo-950 text-indigo-300 border border-indigo-700">
                    Relevance: {(res.relevance_score * 100).toFixed(1)}%
                  </span>
                </div>
                <h4 className="text-xs font-bold text-white">{res.title}</h4>
                <p className="text-[11px] font-mono text-slate-500">{res.source_file}</p>
                <p className="text-xs text-slate-300 bg-slate-950 p-2.5 rounded-lg border border-slate-800/80 line-clamp-3">
                  {res.snippet}
                </p>
                {res.recommended_action && (
                  <div className="text-[11px] text-emerald-400 bg-emerald-950/40 p-2 rounded-lg border border-emerald-800/60">
                    <strong>Recommended Action:</strong> {res.recommended_action}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Main Document Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredArticles.map((art) => (
          <div
            key={art.id}
            onClick={() => setSelectedArticle(art)}
            className="flex flex-col justify-between rounded-2xl border border-slate-800 bg-slate-900/60 p-5 space-y-4 hover:border-indigo-500/40 hover:bg-slate-900 transition-all cursor-pointer group"
          >
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-slate-800 text-indigo-400">
                  {art.category}
                </span>
                <span className="text-[10px] text-slate-500 font-mono">{art.id}</span>
              </div>

              <h3 className="text-xs font-bold text-white group-hover:text-indigo-300 transition-colors">
                {art.title}
              </h3>

              <p className="text-[11px] font-mono text-slate-500 line-clamp-1">{art.source_file}</p>

              <p className="text-xs text-slate-400 line-clamp-3 leading-relaxed">
                {art.content.replace(/#/g, '').trim()}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-800/80">
              {art.tags.map((tag, idx) => (
                <span key={idx} className="rounded bg-slate-950 px-1.5 py-0.5 text-[10px] text-slate-400 font-mono">
                  #{tag}
                </span>
              ))}
            </div>
          </div>
        ))}
      </div>

      {/* View Document Modal */}
      {selectedArticle && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="relative w-full max-w-3xl rounded-2xl border border-slate-800 bg-slate-900 shadow-2xl my-8 overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-800 px-6 py-4 bg-slate-950/60">
              <div>
                <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-indigo-950 text-indigo-400 border border-indigo-800">
                  {selectedArticle.id} • {selectedArticle.category}
                </span>
                <h3 className="text-base font-bold text-white mt-1">{selectedArticle.title}</h3>
                <p className="text-xs font-mono text-slate-500">{selectedArticle.source_file}</p>
              </div>
              <button
                onClick={() => setSelectedArticle(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="p-6 max-h-[70vh] overflow-y-auto font-sans text-xs text-slate-200 leading-relaxed whitespace-pre-wrap">
              {selectedArticle.content}
            </div>

            <div className="flex items-center justify-between border-t border-slate-800 px-6 py-3 bg-slate-950/60 text-xs text-slate-400">
              <div className="flex gap-1.5">
                {selectedArticle.tags.map((t, idx) => (
                  <span key={idx} className="font-mono text-[10px] bg-slate-900 px-2 py-0.5 rounded border border-slate-800">
                    #{t}
                  </span>
                ))}
              </div>
              <button
                onClick={() => setSelectedArticle(null)}
                className="rounded-xl bg-slate-800 px-3.5 py-1.5 text-xs text-slate-200 hover:bg-slate-700 font-medium"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add Runbook Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className="w-full max-w-2xl rounded-2xl border border-slate-800 bg-slate-900 shadow-2xl p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <PlusCircle className="h-5 w-5 text-indigo-400" />
                Add Enterprise IT Runbook / SOP
              </h3>
              <button onClick={() => setShowAddModal(false)} className="text-slate-400 hover:text-white">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreateArticle} className="space-y-3 text-xs">
              <div>
                <label className="block font-medium text-slate-300 mb-1">Runbook Title *</label>
                <input
                  type="text"
                  required
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="e.g. Redis Cluster MaxMemory Eviction & OOM Troubleshooting"
                  className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-300 mb-1">Category</label>
                  <select
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value)}
                    className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-white focus:border-indigo-500 focus:outline-none"
                  >
                    <option value="NETWORK">NETWORK</option>
                    <option value="DATABASE">DATABASE</option>
                    <option value="KUBERNETES">KUBERNETES</option>
                    <option value="AUTHENTICATION">AUTHENTICATION</option>
                    <option value="APPLICATION">APPLICATION</option>
                    <option value="INFRASTRUCTURE">INFRASTRUCTURE</option>
                    <option value="SECURITY">SECURITY</option>
                  </select>
                </div>
                <div>
                  <label className="block font-medium text-slate-300 mb-1">Tags (Comma-separated)</label>
                  <input
                    type="text"
                    value={newTags}
                    onChange={(e) => setNewTags(e.target.value)}
                    placeholder="redis, cache, memory, oom"
                    className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block font-medium text-slate-300 mb-1">Markdown Content & Diagnostic Steps *</label>
                <textarea
                  rows={8}
                  required
                  value={newContent}
                  onChange={(e) => setNewContent(e.target.value)}
                  placeholder="Paste runbook markdown with ## Diagnostic Steps and ## Recommended Safe Remediation..."
                  className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 font-mono text-[11px] text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="rounded-xl px-4 py-2 text-slate-400 hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-indigo-600 px-4 py-2 font-bold text-white hover:bg-indigo-500 shadow-md shadow-indigo-600/30 cursor-pointer"
                >
                  Index into Vector Store
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
