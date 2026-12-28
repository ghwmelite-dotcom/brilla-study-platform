import { useState, useRef, useEffect } from 'react';
import { Send, X, Smile, Paperclip, Image, FileText, Loader2, Mic } from 'lucide-react';
import { useChatStore } from '@/stores/chatStore';
import { cn } from '@/utils';

const EMOJI_LIST = ['😀', '😂', '❤️', '👍', '🙏', '🎉', '🔥', '💯', '✨', '🤔', '😊', '👏'];

interface AttachmentPreview {
  id: string;
  file: File;
  preview?: string;
  type: 'image' | 'document';
}

export function ChatInput() {
  const { sendMessage, replyingTo, setReplyingTo, isSendingMessage } = useChatStore();
  const [message, setMessage] = useState(() => useChatStore.getState().draft);
  useEffect(() => {
    useChatStore.setState({ draft: '' });
  }, []);
  const [showEmoji, setShowEmoji] = useState(false);
  const [showAttachMenu, setShowAttachMenu] = useState(false);
  const [attachments, setAttachments] = useState<AttachmentPreview[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const recording = useRef<MediaRecorder | null>(null);
  const alive = useRef(false);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      recording.current?.stream.getTracks().forEach((t) => t.stop());
    };
  }, []);
  async function record() {
    if (recording.current) {
      recording.current.stop();
      return;
    }
    let acquired: MediaStream | undefined;
    try {
      const stream = (acquired = await navigator.mediaDevices.getUserMedia({ audio: true }));
      if (!alive.current) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      const rec = new MediaRecorder(stream, { mimeType: 'audio/webm' });
      recording.current = rec;
      rec.ondataavailable = (e) => {
        if (alive.current && e.data.size)
          setAttachments([
            {
              id: crypto.randomUUID(),
              file: new File([e.data], 'voice.webm', { type: 'audio/webm' }),
              type: 'document',
            },
          ]);
      };
      rec.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        recording.current = null;
        if (alive.current) setIsUploading(false);
      };
      rec.start();
      setIsUploading(true);
      window.setTimeout(() => {
        if (rec.state === 'recording') rec.stop();
      }, 60000);
    } catch {
      acquired?.getTracks().forEach((track) => track.stop());
      recording.current = null;
      setIsUploading(false);
      useChatStore.setState({ connectionError: 'Recording unavailable. Check microphone permissions.' });
    }
  }
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (replyingTo) {
      inputRef.current?.focus();
    }
  }, [replyingTo]);

  const handleSend = async () => {
    if ((!message.trim() && attachments.length === 0) || isSendingMessage || isUploading) return;

    void sendMessage(message.trim(), replyingTo?.id, attachments[0]?.file);
    setMessage('');
    setAttachments([]);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const insertEmoji = (emoji: string) => {
    setMessage((prev) => prev + emoji);
    setShowEmoji(false);
    inputRef.current?.focus();
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>, type: 'image' | 'document') => {
    const file = e.target.files?.[0];
    if (file && file.size <= 3 * 1024 * 1024) setAttachments([{ id: crypto.randomUUID(), file, type }]);
    else if (file) useChatStore.setState({ connectionError: 'Choose a file up to 3 MB.' });
    setShowAttachMenu(false);
    e.target.value = '';
  };

  const removeAttachment = (index: number) => {
    setAttachments((prev) => prev.filter((_, i) => i !== index));
  };

  return (
    <div className="p-3 border-t border-neutral-200 shrink-0">
      {/* Reply preview */}
      {replyingTo && (
        <div className="flex items-center justify-between gap-2 mb-2 p-2 bg-neutral-100 rounded-lg">
          <div className="min-w-0">
            <p className="text-xs text-primary font-medium">Replying to {replyingTo.sender?.name}</p>
            <p className="text-xs text-neutral-500 truncate">{replyingTo.content}</p>
          </div>
          <button
            onClick={() => setReplyingTo(null)}
            className="p-1 hover:bg-neutral-200 rounded-full transition-colors"
          >
            <X className="w-4 h-4 text-neutral-500" />
          </button>
        </div>
      )}

      {/* Attachment previews */}
      {attachments.length > 0 && (
        <div className="flex gap-2 mb-2 flex-wrap">
          {attachments.map((attachment, index) => (
            <div key={attachment.id} className="relative group">
              {attachment.type === 'image' && attachment.preview ? (
                <div className="w-16 h-16 rounded-lg overflow-hidden border border-neutral-200">
                  <img src={attachment.preview} alt="Preview" className="w-full h-full object-cover" />
                </div>
              ) : (
                <div className="w-16 h-16 rounded-lg bg-neutral-100 flex items-center justify-center border border-neutral-200">
                  <FileText className="w-6 h-6 text-neutral-500" />
                </div>
              )}
              <button
                aria-label="Remove attachment"
                onClick={() => removeAttachment(index)}
                className="absolute -top-1 -right-1 w-5 h-5 bg-red-500 text-white rounded-full flex items-center justify-center opacity-100 transition-opacity"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Input area */}
      <div className="flex items-end gap-2">
        {/* Attachment button */}
        <div className="relative">
          <button
            onClick={() => setShowAttachMenu(!showAttachMenu)}
            className="p-2 hover:bg-neutral-100 rounded-full transition-colors"
          >
            <Paperclip className="w-5 h-5 text-neutral-500" />
          </button>

          {showAttachMenu && (
            <div className="absolute bottom-full left-0 mb-2 p-2 bg-white rounded-lg shadow-lg border border-neutral-200 min-w-[140px]">
              <button
                onClick={() => imageInputRef.current?.click()}
                className="w-full flex items-center gap-2 px-3 py-2 text-sm text-neutral-700 hover:bg-neutral-100 rounded-lg transition-colors"
              >
                <Image className="w-4 h-4 text-green-600" />
                Photo
              </button>
              <button
                onClick={() => fileInputRef.current?.click()}
                className="w-full flex items-center gap-2 px-3 py-2 text-sm text-neutral-700 hover:bg-neutral-100 rounded-lg transition-colors"
              >
                <FileText className="w-4 h-4 text-blue-600" />
                Document
              </button>
            </div>
          )}

          {/* Hidden file inputs */}
          <input
            ref={imageInputRef}
            type="file"
            accept="image/png,image/jpeg"
            className="hidden"
            onChange={(e) => handleFileSelect(e, 'image')}
          />
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf"
            className="hidden"
            onChange={(e) => handleFileSelect(e, 'document')}
          />
        </div>

        {typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported('audio/webm') && (
          <button
            type="button"
            aria-label={isUploading ? 'Stop recording' : 'Record a voice note'}
            className="p-2"
            onClick={record}
          >
            {isUploading ? 'Stop' : <Mic size={18} />}
          </button>
        )}
        {/* Emoji picker */}
        <div className="relative">
          <button
            onClick={() => setShowEmoji(!showEmoji)}
            className="p-2 hover:bg-neutral-100 rounded-full transition-colors"
          >
            <Smile className="w-5 h-5 text-neutral-500" />
          </button>

          {showEmoji && (
            <>
              {/* Backdrop to close picker */}
              <div className="fixed inset-0 z-40" onClick={() => setShowEmoji(false)} />
              {/* Emoji grid */}
              <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 p-3 bg-white rounded-xl shadow-xl border border-neutral-200 z-50 w-[200px] max-h-[200px] overflow-y-auto">
                <div className="grid grid-cols-4 gap-2">
                  {EMOJI_LIST.map((emoji) => (
                    <button
                      key={emoji}
                      onClick={() => insertEmoji(emoji)}
                      className="w-10 h-10 flex items-center justify-center hover:bg-neutral-100 rounded-lg transition-colors text-xl active:scale-90"
                    >
                      {emoji}
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>

        {/* Text input */}
        <div className="flex-1 relative">
          <textarea
            maxLength={2000}
            ref={inputRef}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Type a message..."
            rows={1}
            className={cn(
              'w-full px-4 py-2.5 bg-neutral-100 rounded-2xl resize-none',
              'text-sm placeholder:text-neutral-400',
              'focus:outline-none focus:ring-2 focus:ring-primary/20',
              'max-h-32',
            )}
            style={{
              height: 'auto',
              minHeight: '40px',
            }}
            onInput={(e) => {
              const target = e.target as HTMLTextAreaElement;
              target.style.height = 'auto';
              target.style.height = Math.min(target.scrollHeight, 128) + 'px';
            }}
          />
        </div>

        {/* Send button */}
        <button
          onClick={handleSend}
          disabled={(!message.trim() && attachments.length === 0) || isSendingMessage || isUploading}
          className={cn(
            'p-2.5 rounded-full transition-all',
            message.trim() || attachments.length > 0
              ? 'bg-primary text-white hover:bg-primary-dark'
              : 'bg-neutral-100 text-neutral-400',
          )}
        >
          {isUploading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Send className="w-5 h-5" />}
        </button>
      </div>
    </div>
  );
}
