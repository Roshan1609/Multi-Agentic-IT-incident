import React, { useState, useEffect, useRef } from 'react';
import { 
  Sparkles, Search, BookOpen, 
  ZoomIn, ZoomOut, RotateCcw, X, 
  Activity, Database, Network, Key, Cpu, Server, Shield
} from 'lucide-react';
import type { VectorGraphResponse, VectorGraphNode, Incident } from '../types';
import { api } from '../services/api';

interface VectorGraphViewProps {
  initialQuery?: string;
  selectedIncident?: Incident | null;
  onSelectArticle?: (articleId: string) => void;
}

export const VectorGraphView: React.FC<VectorGraphViewProps> = ({
  initialQuery = '',
  selectedIncident = null,
  onSelectArticle,
}) => {
  const [graphData, setGraphData] = useState<VectorGraphResponse | null>(null);
  const [searchQuery, setSearchQuery] = useState(initialQuery);
  const [activeQuery, setActiveQuery] = useState(initialQuery);
  const [selectedNode, setSelectedNode] = useState<VectorGraphNode | null>(null);
  const [hoveredNode, setHoveredNode] = useState<VectorGraphNode | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [similarityThreshold, setSimilarityThreshold] = useState<number>(0.18);
  const [isLoading, setIsLoading] = useState(false);
  const [zoomLevel, setZoomLevel] = useState<number>(1);
  const [panOffset, setPanOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [allIncidents, setAllIncidents] = useState<Incident[]>([]);
  const [selectedIncidentForProjection, setSelectedIncidentForProjection] = useState<string>('');

  const svgRef = useRef<SVGSVGElement | null>(null);

  const fetchGraph = async (queryText?: string) => {
    setIsLoading(true);
    try {
      const data = await api.getVectorGraph(queryText, 3);
      setGraphData(data);
    } catch (err) {
      console.error('Failed to load vector graph data:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchGraph(activeQuery);
    api.listIncidents().then(setAllIncidents).catch(console.error);
  }, [activeQuery]);

  useEffect(() => {
    if (selectedIncident) {
      const queryStr = `${selectedIncident.title} ${selectedIncident.category} ${selectedIncident.description}`;
      setSearchQuery(queryStr);
      setActiveQuery(queryStr);
      setSelectedIncidentForProjection(selectedIncident.id);
    }
  }, [selectedIncident]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setActiveQuery(searchQuery);
  };

  const handleClearQuery = () => {
    setSearchQuery('');
    setActiveQuery('');
    setSelectedIncidentForProjection('');
    fetchGraph('');
  };

  const handleIncidentProjectionSelect = (incidentId: string) => {
    setSelectedIncidentForProjection(incidentId);
    if (!incidentId) {
      handleClearQuery();
      return;
    }
    const inc = allIncidents.find(i => i.id === incidentId);
    if (inc) {
      const q = `${inc.title} ${inc.category} ${inc.description.slice(0, 150)}`;
      setSearchQuery(q);
      setActiveQuery(q);
    }
  };

  // Zoom and Pan Handlers
  const handleZoom = (delta: number) => {
    setZoomLevel(prev => Math.min(Math.max(prev + delta, 0.6), 2.2));
  };

  const handleResetView = () => {
    setZoomLevel(1);
    setPanOffset({ x: 0, y: 0 });
  };

  const handleMouseDown = (e: React.MouseEvent) => {
    if (e.button === 0) {
      setIsDragging(true);
      setDragStart({ x: e.clientX - panOffset.x, y: e.clientY - panOffset.y });
    }
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (isDragging) {
      setPanOffset({
        x: e.clientX - dragStart.x,
        y: e.clientY - dragStart.y,
      });
    }
  };

  const handleMouseUp = () => {
    setIsDragging(false);
  };

  const getCategoryColor = (category: string) => {
    switch (category.toUpperCase()) {
      case 'NETWORK': return '#3B82F6';
      case 'DATABASE': return '#8B5CF6';
      case 'KUBERNETES': return '#10B981';
      case 'AUTHENTICATION': return '#F59E0B';
      case 'APPLICATION': return '#F43F5E';
      case 'INFRASTRUCTURE': return '#06B6D4';
      case 'SECURITY': return '#EF4444';
      case 'QUERY': return '#38BDF8';
      default: return '#94A3B8';
    }
  };

  const getCategoryIcon = (category: string) => {
    switch (category.toUpperCase()) {
      case 'NETWORK': return <Network className="h-3.5 w-3.5" />;
      case 'DATABASE': return <Database className="h-3.5 w-3.5" />;
      case 'KUBERNETES': return <Cpu className="h-3.5 w-3.5" />;
      case 'AUTHENTICATION': return <Key className="h-3.5 w-3.5" />;
      case 'APPLICATION': return <Activity className="h-3.5 w-3.5" />;
      case 'INFRASTRUCTURE': return <Server className="h-3.5 w-3.5" />;
      case 'SECURITY': return <Shield className="h-3.5 w-3.5" />;
      default: return <BookOpen className="h-3.5 w-3.5" />;
    }
  };

  // Filter nodes and edges by category and threshold
  const filteredNodes = (graphData?.nodes || []).filter(node => {
    if (selectedCategory === 'ALL') return true;
    return node.category.toUpperCase() === selectedCategory.toUpperCase();
  });

  const nodeMap = new Map((graphData?.nodes || []).map(n => [n.id, n]));
  if (graphData?.query_node) {
    nodeMap.set(graphData.query_node.id, graphData.query_node);
  }

  const filteredEdges = (graphData?.edges || []).filter(edge => {
    if (edge.similarity_score < similarityThreshold && edge.source !== 'query-vector-node') {
      return false;
    }
    const srcNode = nodeMap.get(edge.source);
    const tgtNode = nodeMap.get(edge.target);
    if (!srcNode || !tgtNode) return false;

    if (selectedCategory !== 'ALL') {
      const srcMatch = srcNode.category.toUpperCase() === selectedCategory.toUpperCase() || srcNode.is_query;
      const tgtMatch = tgtNode.category.toUpperCase() === selectedCategory.toUpperCase();
      return srcMatch && tgtMatch;
    }
    return true;
  });

  const categoriesList = ['ALL', 'NETWORK', 'DATABASE', 'KUBERNETES', 'AUTHENTICATION', 'APPLICATION', 'INFRASTRUCTURE', 'SECURITY'];

  return (
    <div className="space-y-4">
      {/* Header & Controls */}
      <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4 bg-slate-900/60 p-4 rounded-2xl border border-slate-800 backdrop-blur-md">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
              <Sparkles className="h-4 w-4" />
            </div>
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              RAG Vector Knowledge Graph & Embedding Space
            </h2>
          </div>
          <p className="text-xs text-slate-400">
            Interactive 2D semantic projection (TF-IDF & Cosine Distance). Project search queries or live incidents to visualize nearest SOP runbooks.
          </p>
        </div>

        {/* Incident Selector for Instant Semantic Projection */}
        <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto">
          <div className="flex items-center gap-1.5 bg-slate-950/80 px-3 py-1.5 rounded-xl border border-slate-800 text-xs">
            <span className="text-[11px] font-medium text-slate-400">Project Incident:</span>
            <select
              value={selectedIncidentForProjection}
              onChange={(e) => handleIncidentProjectionSelect(e.target.value)}
              className="bg-transparent text-xs text-blue-400 font-medium focus:outline-none cursor-pointer"
            >
              <option value="" className="bg-slate-900 text-slate-300">-- None (Freeform Query) --</option>
              {allIncidents.map((inc) => (
                <option key={inc.id} value={inc.id} className="bg-slate-900 text-slate-200">
                  {inc.id}: {inc.title.slice(0, 45)}...
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Search Bar & Category Filter Bar */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 bg-slate-900/40 p-3 rounded-2xl border border-slate-800">
        <form onSubmit={handleSearchSubmit} className="flex-1 flex gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search or enter symptoms to project query vector (e.g. '0x800B0109 TLS certificate expired' or 'HikariCP 53300')..."
              className="w-full rounded-xl border border-slate-800 bg-slate-950/80 pl-10 pr-4 py-2 text-xs text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={handleClearQuery}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
          <button
            type="submit"
            disabled={isLoading}
            className="flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 px-4 py-2 text-xs font-semibold text-white shadow-md shadow-indigo-500/20 hover:from-indigo-500 hover:to-blue-500 transition-all cursor-pointer disabled:opacity-50"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>Project Vector</span>
          </button>
        </form>

        <div className="flex items-center gap-2">
          {/* Similarity Threshold Slider */}
          <div className="hidden xl:flex items-center gap-2 bg-slate-950/60 px-3 py-1.5 rounded-xl border border-slate-800 text-[11px] text-slate-400">
            <span>Edge Sim &ge; {(similarityThreshold * 100).toFixed(0)}%</span>
            <input
              type="range"
              min="0.05"
              max="0.60"
              step="0.05"
              value={similarityThreshold}
              onChange={(e) => setSimilarityThreshold(parseFloat(e.target.value))}
              className="w-16 accent-indigo-500 cursor-pointer"
            />
          </div>

          {/* Zoom & Reset Controls */}
          <div className="flex items-center gap-1 bg-slate-950/60 p-1 rounded-xl border border-slate-800">
            <button
              onClick={() => handleZoom(0.15)}
              className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg"
              title="Zoom In"
            >
              <ZoomIn className="h-4 w-4" />
            </button>
            <button
              onClick={() => handleZoom(-0.15)}
              className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg"
              title="Zoom Out"
            >
              <ZoomOut className="h-4 w-4" />
            </button>
            <button
              onClick={handleResetView}
              className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg"
              title="Reset View"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Category Filter Pills */}
      <div className="flex flex-wrap items-center gap-1.5">
        {categoriesList.map((cat) => {
          const isSelected = selectedCategory === cat;
          const color = cat === 'ALL' ? '#6366F1' : getCategoryColor(cat);
          return (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={`flex items-center gap-1.5 rounded-xl px-3 py-1 text-xs font-semibold transition-all cursor-pointer ${
                isSelected
                  ? 'bg-slate-800 text-white border shadow-sm'
                  : 'bg-slate-950/40 text-slate-400 border border-slate-800 hover:text-slate-200 hover:bg-slate-800/40'
              }`}
              style={{
                borderColor: isSelected ? color : undefined,
                color: isSelected ? '#FFFFFF' : undefined,
              }}
            >
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: color }}
              />
              <span>{cat}</span>
              {cat !== 'ALL' && graphData?.clusters && (
                <span className="text-[10px] opacity-60">
                  ({graphData.clusters.find(c => c.category === cat)?.doc_count || 0})
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Active Query Banner */}
      {graphData?.query_node && (
        <div className="flex items-center justify-between bg-gradient-to-r from-sky-950/40 via-indigo-950/30 to-blue-950/40 p-3 rounded-2xl border border-sky-500/30 text-xs">
          <div className="flex items-center gap-2 text-sky-300">
            <span className="relative flex h-2.5 w-2.5">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-sky-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-sky-500"></span>
            </span>
            <span className="font-semibold text-white">Active Vector Projection:</span>
            <span className="text-sky-200 font-mono italic truncate max-w-lg">"{graphData.query_node.snippet}"</span>
          </div>
          <button
            onClick={handleClearQuery}
            className="text-[11px] font-medium text-sky-400 hover:text-white underline cursor-pointer"
          >
            Clear Projection
          </button>
        </div>
      )}

      {/* Main Vector Space Canvas / SVG Container */}
      <div 
        className="relative w-full h-[580px] rounded-2xl border border-slate-800 bg-gradient-to-b from-slate-950 via-slate-900/90 to-slate-950 overflow-hidden shadow-2xl cursor-grab active:cursor-grabbing select-none"
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
      >
        {/* Background Grid Pattern */}
        <div 
          className="absolute inset-0 opacity-15 pointer-events-none"
          style={{
            backgroundImage: `radial-gradient(circle, #475569 1px, transparent 1px)`,
            backgroundSize: '24px 24px',
          }}
        />

        {/* SVG Graphic Canvas */}
        <svg
          ref={svgRef}
          viewBox="0 0 900 600"
          className="w-full h-full"
          style={{
            transform: `translate(${panOffset.x}px, ${panOffset.y}px) scale(${zoomLevel})`,
            transformOrigin: 'center center',
            transition: isDragging ? 'none' : 'transform 0.15s ease-out',
          }}
        >
          <defs>
            {/* Glow Filter for Query Laser Beams and Matched Nodes */}
            <filter id="laser-glow" x="-20%" y="-20%" width="140%" height="140%">
              <feGaussianBlur stdDeviation="3.5" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>

            <filter id="node-glow" x="-30%" y="-30%" width="160%" height="160%">
              <feGaussianBlur stdDeviation="4" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>

            {/* Gradient Definitions for Clusters */}
            {graphData?.clusters.map(cluster => (
              <radialGradient
                key={`grad-${cluster.category}`}
                id={`cluster-grad-${cluster.category}`}
                cx="50%"
                cy="50%"
                r="50%"
              >
                <stop offset="0%" stopColor={cluster.color} stopOpacity="0.16" />
                <stop offset="70%" stopColor={cluster.color} stopOpacity="0.05" />
                <stop offset="100%" stopColor={cluster.color} stopOpacity="0.0" />
              </radialGradient>
            ))}
          </defs>

          {/* 1. Render Cluster Background Hulls */}
          {graphData?.clusters.map((cluster) => {
            if (selectedCategory !== 'ALL' && selectedCategory !== cluster.category) {
              return null;
            }
            return (
              <g key={`cluster-${cluster.category}`} className="pointer-events-none">
                <circle
                  cx={cluster.centroid_x}
                  cy={cluster.centroid_y}
                  r={cluster.radius}
                  fill={`url(#cluster-grad-${cluster.category})`}
                  stroke={cluster.color}
                  strokeWidth="1"
                  strokeDasharray="4 4"
                  strokeOpacity="0.3"
                />
                <text
                  x={cluster.centroid_x}
                  y={cluster.centroid_y - cluster.radius + 16}
                  fill={cluster.color}
                  fontSize="10"
                  fontWeight="bold"
                  textAnchor="middle"
                  opacity="0.75"
                  className="font-mono uppercase tracking-wider"
                >
                  {cluster.label} ({cluster.doc_count})
                </text>
              </g>
            );
          })}

          {/* 2. Render Semantic Similarity Edges */}
          {filteredEdges.map((edge, idx) => {
            const src = nodeMap.get(edge.source);
            const tgt = nodeMap.get(edge.target);
            if (!src || !tgt) return null;

            const isQueryEdge = edge.source === 'query-vector-node' || edge.target === 'query-vector-node';
            const strokeColor = isQueryEdge ? '#38BDF8' : '#475569';
            const strokeWidth = isQueryEdge ? 2.5 : Math.max(1, edge.similarity_score * 3.5);
            const strokeOpacity = isQueryEdge ? 0.9 : Math.max(0.2, edge.similarity_score * 0.8);

            return (
              <g key={`edge-${idx}`}>
                <line
                  x1={src.x}
                  y1={src.y}
                  x2={tgt.x}
                  y2={tgt.y}
                  stroke={strokeColor}
                  strokeWidth={strokeWidth}
                  strokeOpacity={strokeOpacity}
                  strokeDasharray={isQueryEdge ? '6 4' : undefined}
                  filter={isQueryEdge ? 'url(#laser-glow)' : undefined}
                  className={isQueryEdge ? 'animate-pulse' : undefined}
                />
                {/* Similarity Score Tag on Laser Beam */}
                {isQueryEdge && (
                  <g transform={`translate(${(src.x + tgt.x) / 2}, ${(src.y + tgt.y) / 2})`}>
                    <rect
                      x="-22"
                      y="-9"
                      width="44"
                      height="18"
                      rx="6"
                      fill="#0F172A"
                      stroke="#38BDF8"
                      strokeWidth="1"
                    />
                    <text
                      x="0"
                      y="3.5"
                      fill="#38BDF8"
                      fontSize="9"
                      fontWeight="bold"
                      textAnchor="middle"
                      className="font-mono"
                    >
                      {(edge.similarity_score * 100).toFixed(0)}% sim
                    </text>
                  </g>
                )}
              </g>
            );
          })}

          {/* 3. Render Document Nodes */}
          {filteredNodes.map((node) => {
            const color = getCategoryColor(node.category);
            const isHovered = hoveredNode?.id === node.id;
            const isSelected = selectedNode?.id === node.id;
            const hasSimilarity = node.similarity_score !== null && node.similarity_score !== undefined;
            const nodeRadius = isSelected ? 16 : isHovered ? 14 : 11;

            return (
              <g
                key={node.id}
                transform={`translate(${node.x}, ${node.y})`}
                onClick={(e) => {
                  e.stopPropagation();
                  setSelectedNode(node);
                  if (onSelectArticle) onSelectArticle(node.id);
                }}
                onMouseEnter={() => setHoveredNode(node)}
                onMouseLeave={() => setHoveredNode(null)}
                className="cursor-pointer transition-transform group"
              >
                {/* Pulse Ring if High Similarity Match */}
                {hasSimilarity && (node.similarity_score ?? 0) > 0.35 && (
                  <circle
                    r={nodeRadius + 8}
                    fill="none"
                    stroke={color}
                    strokeWidth="1.5"
                    strokeOpacity="0.6"
                    className="animate-ping"
                  />
                )}

                {/* Outer Glow Ring on Selection / Hover */}
                {(isSelected || isHovered) && (
                  <circle
                    r={nodeRadius + 5}
                    fill="none"
                    stroke={color}
                    strokeWidth="2"
                    filter="url(#node-glow)"
                    strokeOpacity="0.8"
                  />
                )}

                {/* Main Node Circle */}
                <circle
                  r={nodeRadius}
                  fill="#0F172A"
                  stroke={color}
                  strokeWidth={isSelected ? 3 : 2}
                  className="transition-all duration-200"
                />

                {/* Inner Center Core Dot */}
                <circle
                  r={nodeRadius - 5}
                  fill={color}
                  fillOpacity="0.85"
                />

                {/* Node ID Label Tag */}
                <text
                  y={nodeRadius + 14}
                  fill="#E2E8F0"
                  fontSize="10"
                  fontWeight="600"
                  textAnchor="middle"
                  className="pointer-events-none font-mono drop-shadow"
                >
                  {node.id}
                </text>

                {/* Match percentage badge */}
                {hasSimilarity && (node.similarity_score ?? 0) > 0.05 && (
                  <g transform={`translate(0, ${-nodeRadius - 10})`}>
                    <rect
                      x="-18"
                      y="-8"
                      width="36"
                      height="16"
                      rx="4"
                      fill="#0284C7"
                      fillOpacity="0.9"
                    />
                    <text
                      x="0"
                      y="3.5"
                      fill="#FFFFFF"
                      fontSize="9"
                      fontWeight="bold"
                      textAnchor="middle"
                      className="font-mono"
                    >
                      {((node.similarity_score ?? 0) * 100).toFixed(0)}%
                    </text>
                  </g>
                )}
              </g>
            );
          })}

          {/* 4. Render Active Query Node (if present) */}
          {graphData?.query_node && (
            <g
              transform={`translate(${graphData.query_node.x}, ${graphData.query_node.y})`}
              onClick={(e) => {
                e.stopPropagation();
                setSelectedNode(graphData.query_node || null);
              }}
              onMouseEnter={() => setHoveredNode(graphData.query_node || null)}
              onMouseLeave={() => setHoveredNode(null)}
              className="cursor-pointer"
            >
              {/* Concentric Animated Radar Wave Rings */}
              <circle r="36" fill="none" stroke="#38BDF8" strokeWidth="1" strokeOpacity="0.2" className="animate-ping" />
              <circle r="24" fill="#38BDF8" fillOpacity="0.1" stroke="#38BDF8" strokeWidth="1.5" strokeDasharray="3 3" />
              
              {/* Center Glow Star / Node */}
              <circle r="15" fill="#0369A1" stroke="#38BDF8" strokeWidth="2.5" filter="url(#laser-glow)" />
              <circle r="7" fill="#F0F9FF" />

              <text
                y="30"
                fill="#38BDF8"
                fontSize="11"
                fontWeight="bold"
                textAnchor="middle"
                className="font-mono drop-shadow uppercase tracking-wider"
              >
                ★ Active Vector
              </text>
            </g>
          )}
        </svg>

        {/* Floating Tooltip on Hover */}
        {hoveredNode && (
          <div 
            className="absolute pointer-events-none z-30 max-w-xs rounded-xl border border-slate-700 bg-slate-900/95 p-3 shadow-2xl backdrop-blur-md transition-all text-xs"
            style={{
              bottom: '20px',
              right: '20px',
            }}
          >
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <span 
                className="px-2 py-0.5 rounded text-[10px] font-bold font-mono border"
                style={{
                  color: getCategoryColor(hoveredNode.category),
                  borderColor: `${getCategoryColor(hoveredNode.category)}40`,
                  backgroundColor: `${getCategoryColor(hoveredNode.category)}15`,
                }}
              >
                {hoveredNode.id} • {hoveredNode.category}
              </span>
              {hoveredNode.similarity_score !== null && hoveredNode.similarity_score !== undefined && (
                <span className="text-[10px] font-mono font-bold text-sky-400 bg-sky-950 px-1.5 py-0.5 rounded border border-sky-800">
                  Cosine Sim: {(hoveredNode.similarity_score * 100).toFixed(1)}%
                </span>
              )}
            </div>
            <h4 className="font-semibold text-white mb-1 line-clamp-1">{hoveredNode.title}</h4>
            <p className="text-[11px] text-slate-400 line-clamp-2 leading-relaxed">{hoveredNode.snippet}</p>
            <div className="flex flex-wrap gap-1 mt-2">
              {hoveredNode.tags.slice(0, 3).map((tag, idx) => (
                <span key={idx} className="rounded bg-slate-950 px-1.5 py-0.5 text-[9px] font-mono text-slate-400">
                  #{tag}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Bottom Left Canvas Legend & Stats */}
        <div className="absolute bottom-4 left-4 bg-slate-950/80 p-2.5 rounded-xl border border-slate-800/80 backdrop-blur-sm text-[11px] text-slate-400 space-y-1">
          <div className="flex items-center gap-3 font-mono">
            <span>Nodes: <strong className="text-white font-bold">{graphData?.nodes.length || 0}</strong></span>
            <span>•</span>
            <span>Edges: <strong className="text-white font-bold">{filteredEdges.length}</strong></span>
            <span>•</span>
            <span>Clusters: <strong className="text-white font-bold">{graphData?.clusters.length || 0}</strong></span>
          </div>
          <p className="text-[10px] text-slate-500">
            Click any node to view full SOP / Runbook details. Drag canvas to pan.
          </p>
        </div>
      </div>

      {/* Selected Document Details Drawer / Modal */}
      {selectedNode && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="relative w-full max-w-2xl rounded-2xl border border-slate-800 bg-slate-900 shadow-2xl my-8 overflow-hidden">
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-slate-800 px-6 py-4 bg-slate-950/60">
              <div className="flex items-center gap-2.5">
                <div 
                  className="flex h-9 w-9 items-center justify-center rounded-xl border"
                  style={{
                    color: getCategoryColor(selectedNode.category),
                    borderColor: `${getCategoryColor(selectedNode.category)}40`,
                    backgroundColor: `${getCategoryColor(selectedNode.category)}15`,
                  }}
                >
                  {getCategoryIcon(selectedNode.category)}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-mono font-bold text-slate-300">{selectedNode.id}</span>
                    <span 
                      className="px-2 py-0.5 rounded text-[10px] font-bold border"
                      style={{
                        color: getCategoryColor(selectedNode.category),
                        borderColor: `${getCategoryColor(selectedNode.category)}40`,
                        backgroundColor: `${getCategoryColor(selectedNode.category)}15`,
                      }}
                    >
                      {selectedNode.category}
                    </span>
                    {selectedNode.similarity_score !== null && selectedNode.similarity_score !== undefined && (
                      <span className="text-[10px] font-mono font-bold text-sky-300 bg-sky-950 px-2 py-0.5 rounded border border-sky-700">
                        Match Score: {(selectedNode.similarity_score * 100).toFixed(1)}%
                      </span>
                    )}
                  </div>
                  <h3 className="text-sm font-bold text-white mt-0.5">{selectedNode.title}</h3>
                </div>
              </div>
              <button
                onClick={() => setSelectedNode(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Modal Content */}
            <div className="p-6 space-y-4 max-h-[65vh] overflow-y-auto text-xs text-slate-300 leading-relaxed font-sans whitespace-pre-wrap">
              <div className="bg-slate-950 p-3 rounded-xl border border-slate-800 font-mono text-[11px] text-slate-400">
                <span>Source File: </span>
                <span className="text-indigo-400">{selectedNode.source_file}</span>
              </div>

              <div className="space-y-2">
                <h4 className="font-semibold uppercase tracking-wider text-slate-400 text-[11px]">
                  Runbook Content / Diagnostic Summary
                </h4>
                <div className="bg-slate-950/70 p-4 rounded-xl border border-slate-800 leading-relaxed text-slate-200">
                  {selectedNode.snippet}
                </div>
              </div>

              {/* Tags */}
              <div className="flex flex-wrap items-center gap-1.5 pt-2">
                {selectedNode.tags.map((tag, i) => (
                  <span key={i} className="rounded bg-slate-950 px-2 py-1 text-[10px] font-mono text-slate-400 border border-slate-800">
                    #{tag}
                  </span>
                ))}
              </div>
            </div>

            {/* Modal Footer */}
            <div className="flex items-center justify-between border-t border-slate-800 px-6 py-3 bg-slate-950/60 text-xs">
              <span className="text-slate-500 font-mono">2D Coordinates: ({selectedNode.x}, {selectedNode.y})</span>
              <button
                onClick={() => setSelectedNode(null)}
                className="rounded-xl bg-slate-800 px-4 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-700 cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
