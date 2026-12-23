import {Check, ChevronDown, Copy, Pencil, Plus, Share2, Trash2, X} from 'lucide-react';
import {useEffect, useRef, useState} from 'react';
import {decodeProfileShareCode, encodeProfileShareCode} from '../data/profiles';
import {Profile, SpammerConfig} from '../types/spammer';

interface ProfileMenuProps {
  profiles: Profile[];
  activeId: string;
  onSelect: (id: string) => void;
  onCreate: (name: string) => void;
  onRename: (id: string, name: string) => void;
  onDuplicate: (id: string) => void;
  onDelete: (id: string) => void;
  onImport: (name: string, config: SpammerConfig) => void;
  placement?: 'topbar' | 'sidebar';
}

export function ProfileMenu({
  profiles,
  activeId,
  onSelect,
  onCreate,
  onRename,
  onDuplicate,
  onDelete,
  onImport,
  placement = 'topbar',
}: ProfileMenuProps) {
  const [open, setOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [importDraft, setImportDraft] = useState('');
  const [shareMsg, setShareMsg] = useState<{kind: 'ok' | 'err'; text: string} | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editValue, setEditValue] = useState('');
  const wrapRef = useRef<HTMLDivElement>(null);

  const active = profiles.find((p) => p.id === activeId) || profiles[0];

  useEffect(() => {
    if (!open) return;
    const onDocDown = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
        setEditingId(null);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        setEditingId(null);
      }
    };
    document.addEventListener('mousedown', onDocDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const handleCreate = () => {
    const trimmed = newName.trim();
    if (!trimmed) return;
    onCreate(trimmed);
    setNewName('');
  };

  const commitRename = () => {
    if (editingId && editValue.trim()) {
      onRename(editingId, editValue.trim());
    }
    setEditingId(null);
    setEditValue('');
  };

  const handleCopyShareCode = async () => {
    const code = encodeProfileShareCode(active);
    try {
      await navigator.clipboard.writeText(code);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = code;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopiedCode(true);
    setShareMsg({kind: 'ok', text: `Copied "${active.name}" share code.`});
    window.setTimeout(() => setCopiedCode(false), 1800);
  };

  const handleImportCode = () => {
    const decoded = decodeProfileShareCode(importDraft);
    if (!decoded.ok) {
      setShareMsg({kind: 'err', text: decoded.error});
      return;
    }
    onImport(decoded.name, decoded.config);
    setImportDraft('');
    setShareMsg({kind: 'ok', text: `Imported "${decoded.name}".`});
  };

  return (
    <div ref={wrapRef} className="relative min-w-0">
      <button
        type="button"
        onClick={() => {
          setOpen((o) => !o);
          setShareMsg(null);
        }}
        aria-haspopup="menu"
        aria-expanded={open}
        title="Switch, share, or import profiles"
        className={`ex-btn-ghost flex items-center justify-between gap-1.5 rounded-lg px-2.5 text-[11.5px] font-medium whitespace-nowrap ${
          placement === 'sidebar' ? 'h-9 w-full' : 'h-8 max-w-[140px] shrink-0'
        }`}
      >
        <span className="truncate">{active?.name || 'Default'}</span>
        <ChevronDown className={`h-3.5 w-3.5 shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} style={{color: 'var(--ex-muted)'}} />
      </button>

      {open && (
        <div
          role="menu"
          className={`z-50 w-64 rounded-xl border p-2.5 shadow-2xl backdrop-blur-md ${
            placement === 'sidebar'
              ? 'absolute bottom-11 left-0'
              : 'absolute right-0 top-9'
          }`}
          style={{
            backgroundColor: 'var(--ex-surface)',
            borderColor: 'var(--ex-border)',
            color: 'var(--ex-text)',
          }}
        >
          <div className="mb-1.5 flex items-center justify-between px-1">
            <span className="text-[10.5px] font-medium text-zinc-400">
              Profiles · {profiles.length}
            </span>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close profiles menu"
              className="text-zinc-400 transition-colors hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="ex-scroll max-h-36 space-y-0.5 overflow-y-auto pr-0.5">
            {profiles.map((p) => {
              const isAct = p.id === activeId;
              const isEditing = editingId === p.id;
              return (
                <div
                  key={p.id}
                  className={`flex h-7 items-center gap-1 rounded-lg px-1.5 transition-colors ${
                    isAct ? 'bg-white/[0.1] text-white' : 'text-zinc-300 hover:bg-white/[0.06] hover:text-white'
                  }`}
                >
                  {isEditing ? (
                    <div className="flex flex-1 items-center gap-1">
                      <input
                        type="text"
                        value={editValue}
                        onChange={(e) => setEditValue(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') commitRename();
                          if (e.key === 'Escape') setEditingId(null);
                        }}
                        autoFocus
                        className="h-6 min-w-0 flex-1 rounded-md border border-[var(--ex-accent)] bg-black/50 px-1.5 text-[11px] text-white outline-none"
                      />
                      <button
                        type="button"
                        onClick={commitRename}
                        aria-label="Save name"
                        className="ex-accent-btn flex h-6 w-6 shrink-0 items-center justify-center rounded-md"
                      >
                        <Check className="h-3 w-3" />
                      </button>
                    </div>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          onSelect(p.id);
                          setOpen(false);
                        }}
                        className="flex min-w-0 flex-1 items-center gap-1.5 text-left text-[11px]"
                      >
                        <span className="flex h-3.5 w-3.5 shrink-0 items-center justify-center">
                          {isAct && <Check className="h-3 w-3 text-[var(--ex-accent)]" />}
                        </span>
                        <span className="truncate font-medium">{p.name}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(p.id);
                          setEditValue(p.name);
                        }}
                        title="Rename profile"
                        aria-label={`Rename ${p.name}`}
                        className="flex h-5 w-5 shrink-0 items-center justify-center rounded text-zinc-400 transition-colors hover:bg-white/10 hover:text-white"
                      >
                        <Pencil className="h-2.5 w-2.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDuplicate(p.id)}
                        title="Duplicate profile"
                        aria-label={`Duplicate ${p.name}`}
                        className="flex h-5 w-5 shrink-0 items-center justify-center rounded text-zinc-400 transition-colors hover:bg-white/10 hover:text-white"
                      >
                        <Copy className="h-2.5 w-2.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDelete(p.id)}
                        title={profiles.length === 1 ? 'Reset default profile' : 'Delete profile'}
                        aria-label={`Delete ${p.name}`}
                        className="flex h-5 w-5 shrink-0 items-center justify-center rounded text-zinc-400 transition-colors hover:bg-rose-500/20 hover:text-rose-200"
                      >
                        <Trash2 className="h-2.5 w-2.5" />
                      </button>
                    </>
                  )}
                </div>
              );
            })}
          </div>

          <div className="mt-2 flex items-center gap-1.5 border-t border-white/[0.08] pt-2">
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleCreate();
              }}
              placeholder="New profile..."
              maxLength={32}
              className="ex-field h-7 min-w-0 flex-1 rounded-lg px-2 text-[11px] text-white outline-none placeholder:text-zinc-500"
            />
            <button
              type="button"
              onClick={handleCreate}
              disabled={!newName.trim()}
              title="Save current setup as new profile"
              aria-label="Create profile"
              className="ex-accent-btn flex h-7 w-7 shrink-0 items-center justify-center rounded-lg transition-colors disabled:opacity-40"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="mt-2 space-y-1.5 border-t border-white/[0.08] pt-2">
            <button
              type="button"
              onClick={handleCopyShareCode}
              className="ex-btn-ghost flex h-7 w-full items-center justify-center gap-1.5 rounded-lg px-2 text-[11px] font-medium text-zinc-200"
            >
              {copiedCode ? (
                <Check className="h-3 w-3 text-emerald-300" aria-hidden="true" />
              ) : (
                <Share2 className="h-3 w-3 text-[var(--ex-accent)]" aria-hidden="true" />
              )}
              {copiedCode ? 'Copied code' : 'Copy share code'}
            </button>

            <div className="flex items-center gap-1.5">
              <input
                type="text"
                value={importDraft}
                onChange={(e) => {
                  setImportDraft(e.target.value);
                  if (shareMsg) setShareMsg(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleImportCode();
                }}
                placeholder="Paste EX1:... code"
                className="ex-field h-7 min-w-0 flex-1 rounded-lg px-2 font-mono text-[10.5px] text-white outline-none placeholder:font-sans placeholder:text-zinc-500"
              />
              <button
                type="button"
                onClick={handleImportCode}
                disabled={!importDraft.trim()}
                className="ex-btn-ghost h-7 shrink-0 rounded-lg px-2.5 text-[11px] font-medium text-zinc-100 disabled:opacity-40"
              >
                Import
              </button>
            </div>

            {shareMsg && (
              <p
                className={`px-0.5 text-[10px] leading-snug ${
                  shareMsg.kind === 'ok' ? 'text-emerald-300' : 'text-rose-300'
                }`}
              >
                {shareMsg.text}
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
