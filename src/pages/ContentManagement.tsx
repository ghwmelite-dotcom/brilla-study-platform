import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  FileText,
  Folder,
  Search,
  Eye,
  CheckCircle2,
  XCircle,
  Clock,
  BookOpen,
  FileQuestion,
  Layers,
  Loader2,
} from 'lucide-react';
import { Card, Badge } from '@/components/common';
import { useAuthStore } from '@/stores/authStore';
import { api } from '@/lib/api';

// Types
interface ContentItem {
  id: string;
  title: string;
  type: 'topic' | 'question' | 'essay' | 'paper' | 'resource';
  subject: string;
  examType: string;
  status: 'draft' | 'published' | 'archived';
  createdAt: string;
  updatedAt: string;
  author: string;
  views?: number;
}

// API response type
interface ContentApiResponse {
  success: boolean;
  data: ContentItem[];
  stats: {
    total: number;
    published: number;
    drafts: number;
    views: number;
  };
}

type ContentType = 'all' | 'topic' | 'question' | 'essay' | 'paper' | 'resource';
type StatusFilter = 'all' | 'draft' | 'published' | 'archived';

// Content Type Icon
function ContentTypeIcon({ type }: { type: string }) {
  const icons: Record<string, React.ElementType> = {
    topic: BookOpen,
    question: FileQuestion,
    essay: FileText,
    paper: Layers,
    resource: Folder,
  };
  const Icon = icons[type] || FileText;
  return <Icon className="w-5 h-5" />;
}

// Status Badge
function StatusBadge({ status }: { status: string }) {
  const variants: Record<string, { variant: 'success' | 'warning' | 'neutral'; label: string }> = {
    published: { variant: 'success', label: 'Published' },
    draft: { variant: 'warning', label: 'Draft' },
    archived: { variant: 'neutral', label: 'Archived' },
  };
  const { variant, label } = variants[status] || { variant: 'neutral', label: status };
  return <Badge variant={variant}>{label}</Badge>;
}

export function ContentManagementPage() {
  const { user } = useAuthStore();
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<ContentType>('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');

  // Content state
  const [content, setContent] = useState<ContentItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [stats, setStats] = useState({
    total: 0,
    published: 0,
    drafts: 0,
    views: 0,
  });

  // Check if user is admin or teacher
  const canManageContent = user?.role === 'admin' || user?.role === 'teacher';

  // Fetch content on mount and when filters change
  useEffect(() => {
    if (!canManageContent) return;

    const fetchContent = async () => {
      setIsLoading(true);
      try {
        const params = new URLSearchParams();
        if (typeFilter !== 'all') params.set('type', typeFilter);
        if (statusFilter !== 'all') params.set('status', statusFilter);
        if (searchQuery) params.set('search', searchQuery);

        const response = (await api.get<ContentItem[]>(`/admin/content?${params.toString()}`)) as ContentApiResponse;

        if (response.success && response.data) {
          setContent(response.data);
          setStats(response.stats || {
            total: response.data.length,
            published: response.data.filter(c => c.status === 'published').length,
            drafts: response.data.filter(c => c.status === 'draft').length,
            views: response.data.reduce((sum, c) => sum + (c.views || 0), 0),
          });
        }
      } catch (err) {
        console.error('Failed to fetch content:', err);
      } finally {
        setIsLoading(false);
      }
    };

    // Debounce search
    const timeoutId = setTimeout(fetchContent, searchQuery ? 300 : 0);
    return () => clearTimeout(timeoutId);
  }, [typeFilter, statusFilter, searchQuery, canManageContent]);

  if (!canManageContent) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Card className="p-12 text-center max-w-md">
          <XCircle className="w-16 h-16 text-red-400 mx-auto mb-4" />
          <h2 className="text-xl font-semibold text-slate-900 mb-2">Access Denied</h2>
          <p className="text-slate-500">
            You need to be a teacher or admin to access content management.
          </p>
        </Card>
      </div>
    );
  }

  // Filter is done server-side now, but we can do client-side filtering for immediate feedback
  const filteredContent = content;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-display font-bold text-slate-900">
            Content Management
          </h1>
          <p className="text-slate-500">
            Inspect the catalogue or open the Studio to prepare questions and papers.
          </p>
        </div>
        <Link className="min-h-12 px-4 py-3 rounded-lg bg-primary-700 text-white" to="/academic-studio">Academic Management Studio</Link>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card className="p-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-blue-100 flex items-center justify-center">
              <Layers className="w-5 h-5 text-blue-600" />
            </div>
            <div>
              <p className="text-2xl font-bold text-slate-900">{stats.total}</p>
              <p className="text-sm text-slate-500">Total Items</p>
            </div>
          </div>
        </Card>
        <Card className="p-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-green-100 flex items-center justify-center">
              <CheckCircle2 className="w-5 h-5 text-green-600" />
            </div>
            <div>
              <p className="text-2xl font-bold text-slate-900">{stats.published}</p>
              <p className="text-sm text-slate-500">Published</p>
            </div>
          </div>
        </Card>
        <Card className="p-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-amber-100 flex items-center justify-center">
              <Clock className="w-5 h-5 text-amber-600" />
            </div>
            <div>
              <p className="text-2xl font-bold text-slate-900">{stats.drafts}</p>
              <p className="text-sm text-slate-500">Drafts</p>
            </div>
          </div>
        </Card>
        <Card className="p-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-purple-100 flex items-center justify-center">
              <Eye className="w-5 h-5 text-purple-600" />
            </div>
            <div>
              <p className="text-2xl font-bold text-slate-900">{stats.views.toLocaleString()}</p>
              <p className="text-sm text-slate-500">Total Views</p>
            </div>
          </div>
        </Card>
      </div>

      {/* Filters */}
      <Card className="p-4">
        <div className="flex flex-col md:flex-row gap-4">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
            <input
              type="text"
              placeholder="Search content..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-primary/20 focus:border-primary"
            />
          </div>
          <div className="flex items-center gap-3">
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value as ContentType)}
              className="px-4 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-primary/20 focus:border-primary"
            >
              <option value="all">All Types</option>
              <option value="topic">Topics</option>
              <option value="question">Questions</option>
              <option value="essay">Essays</option>
              <option value="paper">Past Papers</option>
              <option value="resource">Resources</option>
            </select>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
              className="px-4 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-primary/20 focus:border-primary"
            >
              <option value="all">All Status</option>
              <option value="published">Published</option>
              <option value="draft">Drafts</option>
              <option value="archived">Archived</option>
            </select>
          </div>
        </div>
      </Card>

      {/* Content List */}
      <Card className="overflow-hidden">
        {isLoading ? (
          <div className="flex items-center justify-center p-12">
            <Loader2 className="w-8 h-8 text-primary animate-spin" />
          </div>
        ) : (
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr>
                <th className="text-left px-6 py-3 text-sm font-medium text-slate-500">Content</th>
                <th className="text-left px-6 py-3 text-sm font-medium text-slate-500">Type</th>
                <th className="text-left px-6 py-3 text-sm font-medium text-slate-500">Subject</th>
                <th className="text-left px-6 py-3 text-sm font-medium text-slate-500">Status</th>
                <th className="text-left px-6 py-3 text-sm font-medium text-slate-500">Views</th>
                <th className="text-left px-6 py-3 text-sm font-medium text-slate-500">Updated</th>
                <th className="text-right px-6 py-3 text-sm font-medium text-slate-500">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {filteredContent.map((item) => (
                <tr key={item.id} className="hover:bg-slate-50 transition-colors">
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-lg bg-slate-100 flex items-center justify-center">
                        <ContentTypeIcon type={item.type} />
                      </div>
                      <div>
                        <p className="font-medium text-slate-900">{item.title}</p>
                        <p className="text-sm text-slate-500">by {item.author}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <Badge variant="neutral" className="capitalize">{item.type}</Badge>
                  </td>
                  <td className="px-6 py-4">
                    <div>
                      <p className="text-slate-900">{item.subject}</p>
                      <p className="text-xs text-slate-500">{item.examType}</p>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <StatusBadge status={item.status} />
                  </td>
                  <td className="px-6 py-4 text-slate-600">
                    {item.views?.toLocaleString() || '-'}
                  </td>
                  <td className="px-6 py-4 text-slate-500 text-sm">
                    {item.updatedAt}
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex items-center justify-end gap-2">
                      <Link className="min-h-12 py-3 text-primary-700 underline" to="/academic-studio">Open Studio</Link>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {filteredContent.length === 0 && (
            <div className="p-12 text-center">
              <FileText className="w-12 h-12 text-slate-300 mx-auto mb-4" />
              <h3 className="text-lg font-semibold text-slate-900 mb-2">No content found</h3>
              <p className="text-slate-500 mb-4">Try adjusting your search or filter criteria.</p>
              <Link className="text-primary-700 underline" to="/academic-studio">Open Studio</Link>
            </div>
          )}
        </div>
        )}
      </Card>

    </div>
  );
}
