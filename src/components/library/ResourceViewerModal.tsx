import {ReadMarker,trackLesson,insightsEnabled} from './PremiumPreview';
import {Link} from 'react-router-dom';
import {brieEnabled,readingEnabled,original,liteEnabled} from './readingPlan';
import {Narrate} from './ReaderTools';
import { useState, useEffect } from 'react';
import {
  X,
  FileText,
  Video,
  Headphones,
  File,
  Gamepad2,
  ExternalLink,
  Star,
  Download,
  Share2,
  BookmarkPlus,
  BookmarkCheck,
  Maximize2,
  Minimize2,
  Trash2,
  AlertTriangle,
  Loader2,
  Pencil,
} from 'lucide-react';
import { fetchWithAuth, getApiUrl } from '@/lib/api';
import { cn } from '@/utils';
import { Button } from '@/components/common';
import { PDFViewer } from './PDFViewer';
import { useAuthStore } from '@/stores/authStore';
import type { LibraryResource, ResourceType } from '@/types';

interface ResourceViewerModalProps {
  resource: LibraryResource | null;
  isOpen: boolean;
  onClose: () => void;
  onBookmark?: (resource: LibraryResource) => void;
  onRate?: (resource: LibraryResource, rating: number) => void;
  onDownload?: (resource: LibraryResource) => void;
  onDelete?: (resource: LibraryResource) => Promise<void>;
  onEdit?: (resource: LibraryResource) => void;
}

const typeIcons: Record<ResourceType, React.ElementType> = {
  pdf: FileText,
  video: Video,
  audio: Headphones,
  document: File,
  interactive: Gamepad2,
  link: ExternalLink,
};

const typeColors: Record<ResourceType, string> = {
  pdf: 'bg-red-100 text-red-600 border-red-200',
  video: 'bg-purple-100 text-purple-600 border-purple-200',
  audio: 'bg-green-100 text-green-600 border-green-200',
  document: 'bg-blue-100 text-blue-600 border-blue-200',
  interactive: 'bg-amber-100 text-amber-600 border-amber-200',
  link: 'bg-gray-100 text-gray-600 border-gray-200',
};

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatDuration(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  if (hours > 0) {
    return `${hours}h ${minutes % 60}m`;
  }
  return `${minutes}min`;
}

export function ResourceViewerModal({
  resource,
  isOpen,
  onClose,
  onBookmark,
  onRate,
  onDownload,
  onDelete,
  onEdit,
}: ResourceViewerModalProps) {
  const { user } = useAuthStore();
  const [isBookmarked, setIsBookmarked] = useState(false);
  const [userRating, setUserRating] = useState(0);
  const [hoverRating, setHoverRating] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [progress, setProgress] = useState(0);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    if (resource) {
      setIsBookmarked(resource.isBookmarked || false);
      // Load user's existing rating if available
      setUserRating(resource.userRating?.rating || 0);
    }
  }, [resource]);

  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (isFullscreen) {
          setIsFullscreen(false);
        } else {
          onClose();
        }
      }
    };

    if (isOpen) {
      document.addEventListener('keydown', handleEscape);
      document.body.style.overflow = 'hidden';
    }

    return () => {
      document.removeEventListener('keydown', handleEscape);
      document.body.style.overflow = '';
    };
  }, [isOpen, isFullscreen, onClose]);

  const [file, setFile] = useState<{source: string; url: string; text?: string}>();
  const source = resource?.contentUrl || '';
  const internal = source.match(/\/api\/library\/files\/resources\/[\w.-]+$/)?.[0];
  useEffect(() => {
    setFile(undefined);
    if (!isOpen || !internal) return;
    const controller = new AbortController();
    let url = '';
    fetchWithAuth(getApiUrl(internal), { signal: controller.signal, redirect: 'error' })
      .then(async response => {
        if (!response.ok) throw new Error();
        const blob = await response.blob();
        if (controller.signal.aborted) return;
        url = URL.createObjectURL(blob);
        const text = internal.endsWith('.md') && blob.size <= 64 * 1024 ? await blob.text() : undefined;
        if (!controller.signal.aborted) setFile({source, url, text});
      }).catch(() => {
        if (!controller.signal.aborted) setFile({source, url: ''});
      });
    return () => { controller.abort(); if (url) URL.revokeObjectURL(url); };
  }, [internal, source, isOpen]);
  if (!isOpen || !resource) return null;
  const content = internal ? (file?.source === source ? file.url : undefined)
    : (/^https:\/\//i.test(source) ? source : '');

  const Icon = typeIcons[resource.resourceType];
  const typeColor = typeColors[resource.resourceType];

  const handleBookmark = () => {
    setIsBookmarked(!isBookmarked);
    onBookmark?.(resource);
  };

  const handleRate = (rating: number) => {
    setUserRating(rating);
    onRate?.(resource, rating);
  };

  const handleDownload = () => {
    if (!content) return;
    onDownload?.(resource);
    if (internal) {
      const a = document.createElement('a');
      a.href = content;
      a.download = resource.title + '.' + internal.split('.').pop();
      a.click();
      return;
    }
    // Open in new tab for download
    window.open(content, '_blank', 'noopener,noreferrer');
  };

  const handleShare = async () => {
    if (navigator.share) {
      await navigator.share({
        title: resource.title,
        text: resource.description,
        url: window.location.href,
      });
    } else {
      navigator.clipboard.writeText(window.location.href);
    }
  };

  const handleDelete = async () => {
    if (!resource || !onDelete) return;
    setIsDeleting(true);
    try {
      await onDelete(resource);
      setShowDeleteConfirm(false);
      onClose();
    } catch (error) {
      console.error('Failed to delete resource:', error);
    } finally {
      setIsDeleting(false);
    }
  };

  // Check if user can edit/delete this resource (admin or owner)
  const canModify = user && (
    user.role === 'admin' ||
    (user.role === 'teacher' && resource.uploadedBy === user.id)
  );

  const canEdit = canModify && onEdit;
  const canDelete = canModify && onDelete;

  // Check if download is allowed
  const canDownload = !!content && resource.isDownloadable !== false;

  const renderContent = () => {
    if (content === undefined) return <p role="status">Loading study file…</p>;
    if (!content) return <p role="alert">{!source && resource.accessLevel !== 'free' ? 'Premium access required.' : 'Study file unavailable. Please reopen to retry.'}</p>;
    if (resource.id.startsWith('bp12-') && internal?.endsWith('.md')) {
      const blocks = file?.text?.trim().split(/\r?\n\r?\n/);
      if (!blocks || blocks.length !== 12 || blocks[2] !== '## Key idea' ||
          blocks[4] !== '## Worked example' || blocks[7] !== '## Your turn' ||
          blocks[9] !== '## Check your reasoning' || !['Original · ' + resource.id, 'Draft · ' + resource.id].includes(blocks[11])) {
        return <p role="alert">This study card could not be read.</p>;
      }
      const measure=insightsEnabled&&user?.role==='student'&&blocks[11]==='Original · '+resource.id;
      return (
        <article key={resource.id} aria-label="BrillaPrep Original"
          className="flex-1 overflow-y-auto space-y-4 p-5 sm:p-8 text-neutral-900 leading-relaxed break-words">
          {measure&&<ReadMarker id={resource.id}/>}
          <p className="text-sm text-neutral-600">{blocks[1]}</p>
          {liteEnabled&&blocks[11]==='Original · '+resource.id&&<Narrate text={blocks.slice(1,9).join('. ').replace(/## /g,'')}/>}
          {readingEnabled&&brieEnabled&&user?.role==='student'&&original.test(resource.id)&&resource.topic&&resource.subject&&blocks[11]==='Original · '+resource.id&&
           <Link className="inline-block py-3 font-semibold text-emerald-800 underline" to="/counselor"
             onClick={()=>{if(measure)trackLesson(resource.id,'brie')}}
             state={{lesson:{id:resource.id,title:resource.title,subject:resource.subject.name,topic:resource.topic.name}}}>Ask Brie about {resource.topic.name}</Link>}
          <h3 className="font-semibold">Key idea</h3>
          <p>{blocks[3]}</p>
          <section className="space-y-2 p-4 rounded-xl bg-neutral-50">
            <h3 className="font-semibold">Worked example</h3>
            <p>{blocks[5]}</p><p>{blocks[6]}</p>
          </section>
          <h3 className="font-semibold">Your turn</h3>
          <p>{blocks[8]}</p>
          <details onToggle={e=>{if(measure&&e.currentTarget.open)trackLesson(resource.id,'answer')}} className="rounded-xl border border-neutral-200 px-4">
            <summary className="py-3 font-semibold cursor-pointer">Show model answer</summary>
            <p className="pb-4">{blocks[10]}</p>
            {readingEnabled&&user?.role==='student'&&resource.subjectId&&resource.topicId&&
              <Link onClick={()=>{if(measure)trackLesson(resource.id,'practice')}} className="inline-block py-3 font-semibold text-emerald-800 underline" to={'/exam/practice?'+new URLSearchParams({mode:'drill',subject:resource.subjectId,topic:resource.topicId,count:'5'})}>Practise this topic</Link>}
          </details>
        </article>
      );
    }
    switch (resource.resourceType) {
      case 'pdf':
        return (
          <div className={cn('flex-1 overflow-hidden', isFullscreen ? 'fixed inset-0 z-50 bg-black' : '')}>
            <PDFViewer
              url={content}
              title={resource.title}
              onProgress={setProgress}
              onDownload={handleDownload}
              canDownload={canDownload}
              className="h-full"
            />
          </div>
        );

      case 'video':
        return (
          <div className={cn('flex-1 bg-black flex items-center justify-center', isFullscreen && 'fixed inset-0 z-50')}>
            <video
              src={content}
              controls
              controlsList={canDownload ? undefined : 'nodownload'}
              className="max-w-full max-h-full"
              onTimeUpdate={(e) => {
                const video = e.target as HTMLVideoElement;
                if (video.duration) {
                  setProgress((video.currentTime / video.duration) * 100);
                }
              }}
            >
              Your browser does not support video playback.
            </video>
          </div>
        );

      case 'audio':
        return (
          <div className="flex-1 flex flex-col items-center justify-center bg-gradient-to-br from-green-50 to-emerald-100 p-8">
            <div className="w-48 h-48 rounded-full bg-gradient-to-br from-green-400 to-emerald-600 flex items-center justify-center shadow-2xl mb-8">
              <Headphones className="w-24 h-24 text-white" />
            </div>
            <h3 className="text-xl font-semibold text-neutral-900 mb-4">{resource.title}</h3>
            <audio
              src={content}
              controls
              controlsList={canDownload ? undefined : 'nodownload'}
              className="w-full max-w-md"
              onTimeUpdate={(e) => {
                const audio = e.target as HTMLAudioElement;
                if (audio.duration) {
                  setProgress((audio.currentTime / audio.duration) * 100);
                }
              }}
            >
              Your browser does not support audio playback.
            </audio>
          </div>
        );

      case 'interactive':
        return (
          <div className={cn('flex-1', isFullscreen && 'fixed inset-0 z-50 bg-white')}>
            <iframe
              src={content}
              title={resource.title}
              className="w-full h-full border-0"
              sandbox="allow-scripts"
            />
          </div>
        );

      case 'link':
        return (
          <div className="flex-1 flex flex-col items-center justify-center p-8">
            <ExternalLink className="w-24 h-24 text-neutral-300 mb-6" />
            <h3 className="text-xl font-semibold text-neutral-900 mb-2">External Resource</h3>
            <p className="text-neutral-500 mb-6 text-center max-w-md">{resource.description}</p>
            <Button onClick={() => window.open(content, '_blank', 'noopener,noreferrer')}>
              Open Link
              <ExternalLink className="w-4 h-4 ml-2" />
            </Button>
          </div>
        );

      default:
        return (
          <div className="flex-1 flex flex-col items-center justify-center p-8">
            <File className="w-24 h-24 text-neutral-300 mb-6" />
            <h3 className="text-xl font-semibold text-neutral-900 mb-2">{resource.title}</h3>
            <p className="text-neutral-500 mb-6 text-center max-w-md">{resource.description}</p>
            {canDownload ? (
              <Button onClick={handleDownload}>
                <Download className="w-4 h-4 mr-2" />
                Download File
              </Button>
            ) : (
              <p className="text-sm text-neutral-400">Download not available for this resource</p>
            )}
          </div>
        );
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/60 backdrop-blur-sm"
        onClick={onClose}
      />

      {/* Modal */}
      <div
        className={cn(
          'relative bg-white rounded-2xl shadow-2xl flex flex-col overflow-hidden',
          'w-[95vw] h-[90vh] max-w-7xl',
          'animate-in fade-in zoom-in-95 duration-200'
        )}
      >
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 sm:px-6 py-4 border-b border-neutral-200 bg-white">
          <div className="flex items-center gap-4">
            <div className={cn('p-2 rounded-lg border', typeColor)}>
              <Icon className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-neutral-900 line-clamp-1">
                {resource.title}
              </h2>
              <div className="flex items-center gap-3 text-sm text-neutral-500">
                {resource.subject && (
                  <span
                    className="px-2 py-0.5 rounded-full text-xs font-medium"
                    style={{
                      backgroundColor: `${resource.subject.color}15`,
                      color: resource.subject.color,
                    }}
                  >
                    {resource.subject.name}
                  </span>
                )}
                {resource.fileSize && (
                  <span>{formatFileSize(resource.fileSize)}</span>
                )}
                {resource.duration && (
                  <span>{formatDuration(resource.duration)}</span>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1">
            {/* Rating */}
            <div className="flex items-center gap-1 sm:mr-4">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  aria-label={`Rate ${star} out of 5`}
                  onClick={() => handleRate(star)}
                  onMouseEnter={() => setHoverRating(star)}
                  onMouseLeave={() => setHoverRating(0)}
                  className="p-0.5 hover:scale-110 transition-transform"
                >
                  <Star
                    className={cn(
                      'w-5 h-5 transition-colors',
                      (hoverRating || userRating) >= star
                        ? 'text-amber-400 fill-amber-400'
                        : 'text-neutral-300'
                    )}
                  />
                </button>
              ))}
            </div>

            <Button
              variant="ghost"
              size="sm"
              onClick={handleBookmark}
              className={isBookmarked ? 'text-primary' : ''}
            >
              {isBookmarked ? (
                <BookmarkCheck className="w-5 h-5" />
              ) : (
                <BookmarkPlus className="w-5 h-5" />
              )}
            </Button>

            <Button variant="ghost" size="sm" onClick={handleShare}>
              <Share2 className="w-5 h-5" />
            </Button>

            {canDownload && (resource.resourceType === 'pdf' || resource.resourceType === 'document') && (
              <Button variant="ghost" size="sm" onClick={handleDownload} title="Download">
                <Download className="w-5 h-5" />
              </Button>
            )}

            {canEdit && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => onEdit(resource)}
                className="text-blue-500 hover:text-blue-600 hover:bg-blue-50"
                title="Edit resource"
              >
                <Pencil className="w-5 h-5" />
              </Button>
            )}

            {canDelete && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setShowDeleteConfirm(true)}
                className="text-red-500 hover:text-red-600 hover:bg-red-50"
                title="Delete resource"
              >
                <Trash2 className="w-5 h-5" />
              </Button>
            )}

            <Button
              variant="ghost"
              size="sm"
              onClick={() => setIsFullscreen(!isFullscreen)}
            >
              {isFullscreen ? (
                <Minimize2 className="w-5 h-5" />
              ) : (
                <Maximize2 className="w-5 h-5" />
              )}
            </Button>

            <Button variant="ghost" size="sm" aria-label="Close resource" onClick={onClose}>
              <X className="w-5 h-5" />
            </Button>
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 flex overflow-hidden">
          {/* Main Viewer */}
          <div className="flex-1 min-w-0 flex flex-col">
            {renderContent()}

            {/* Progress bar */}
            {progress > 0 && (
              <div className="h-1 bg-neutral-200">
                <div
                  className="h-full bg-primary transition-all duration-300"
                  style={{ width: `${progress}%` }}
                />
              </div>
            )}
          </div>

          {/* Sidebar with details */}
          <div className="w-80 border-l border-neutral-200 bg-neutral-50 p-6 overflow-y-auto hidden lg:block">
            <h3 className="font-semibold text-neutral-900 mb-3">About this resource</h3>
            <p className="text-sm text-neutral-600 mb-6">{resource.description}</p>

            <div className="space-y-4">
              {/* Stats */}
              <div className="bg-white rounded-lg p-4 border border-neutral-200">
                <h4 className="text-xs font-medium text-neutral-500 uppercase tracking-wide mb-3">
                  Statistics
                </h4>
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <p className="text-neutral-500">Views</p>
                    <p className="font-semibold text-neutral-900">{(resource.views ?? 0).toLocaleString()}</p>
                  </div>
                  <div>
                    <p className="text-neutral-500">Downloads</p>
                    <p className="font-semibold text-neutral-900">{(resource.downloads ?? 0).toLocaleString()}</p>
                  </div>
                  {resource.rating && (
                    <div>
                      <p className="text-neutral-500">Rating</p>
                      <p className="font-semibold text-neutral-900 flex items-center gap-1">
                        <Star className="w-4 h-4 text-amber-400 fill-amber-400" />
                        {resource.rating.toFixed(1)}
                      </p>
                    </div>
                  )}
                  {resource.ratingCount && (
                    <div>
                      <p className="text-neutral-500">Reviews</p>
                      <p className="font-semibold text-neutral-900">{resource.ratingCount}</p>
                    </div>
                  )}
                </div>
              </div>

              {/* Tags */}
              {resource.tags && resource.tags.length > 0 && (
                <div className="bg-white rounded-lg p-4 border border-neutral-200">
                  <h4 className="text-xs font-medium text-neutral-500 uppercase tracking-wide mb-3">
                    Tags
                  </h4>
                  <div className="flex flex-wrap gap-2">
                    {resource.tags.map((tag) => (
                      <span
                        key={tag}
                        className="px-2 py-1 bg-neutral-100 text-neutral-600 text-xs rounded-full"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Access Level */}
              <div className="bg-white rounded-lg p-4 border border-neutral-200">
                <h4 className="text-xs font-medium text-neutral-500 uppercase tracking-wide mb-3">
                  Access
                </h4>
                <span
                  className={cn(
                    'px-3 py-1 rounded-full text-sm font-medium',
                    resource.accessLevel === 'free'
                      ? 'bg-green-100 text-green-700'
                      : resource.accessLevel === 'basic'
                      ? 'bg-blue-100 text-blue-700'
                      : 'bg-amber-100 text-amber-700'
                  )}
                >
                  {resource.accessLevel === 'free'
                    ? 'Free'
                    : resource.accessLevel === 'basic'
                    ? 'Basic'
                    : 'Premium'}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Delete Confirmation Dialog */}
      {showDeleteConfirm && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-black/50"
            onClick={() => setShowDeleteConfirm(false)}
          />
          <div className="relative bg-white rounded-xl shadow-2xl w-full max-w-md p-6 animate-in fade-in zoom-in-95">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-12 h-12 rounded-full bg-red-100 flex items-center justify-center">
                <AlertTriangle className="w-6 h-6 text-red-600" />
              </div>
              <div>
                <h3 className="text-lg font-semibold text-neutral-900">Delete Resource</h3>
                <p className="text-sm text-neutral-500">This action cannot be undone</p>
              </div>
            </div>

            <p className="text-neutral-600 mb-6">
              Are you sure you want to delete "<span className="font-medium">{resource.title}</span>"?
              This will remove the resource from the library.
            </p>

            <div className="flex justify-end gap-3">
              <Button
                variant="outline"
                onClick={() => setShowDeleteConfirm(false)}
                disabled={isDeleting}
              >
                Cancel
              </Button>
              <Button
                variant="primary"
                onClick={handleDelete}
                disabled={isDeleting}
                className="bg-red-600 hover:bg-red-700 text-white"
              >
                {isDeleting ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Deleting...
                  </>
                ) : (
                  <>
                    <Trash2 className="w-4 h-4 mr-2" />
                    Delete
                  </>
                )}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
