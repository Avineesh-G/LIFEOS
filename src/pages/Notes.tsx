import React, { useState, useMemo, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { format } from 'date-fns';
import { triggerHaptic } from '../utils/haptics';
import { useM3Feedback } from '../components/m3/M3FeedbackContext';
import { useWindowedList } from '../hooks/useWindowedList';
import type { AppData, NoteItem } from '../types';
import {
  LargeTitleHeader,
  GroupedList,
  ListRow,
  SearchPill,
  Button,
  Sheet,
  TextField,
  EmptyState,
  NotePencil,
  Plus,
} from '../ui';

interface NotesProps {
  data: AppData;
  updateData: (partial: Partial<AppData>) => Promise<AppData>;
}

export default function Notes({ data, updateData }: NotesProps) {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { confirmDelete, showSavedFeedback, showEditedFeedback } = useM3Feedback();

  const [search, setSearch] = useState('');
  const [editingNote, setEditingNote] = useState<NoteItem | null>(null);
  const [isEditorOpen, setIsEditorOpen] = useState(false);

  useEffect(() => {
    if (searchParams.get('action') !== 'new') return;
    setEditingNote(null);
    setTitle('');
    setContent('');
    setIsEditorOpen(true);
    const next = new URLSearchParams(searchParams);
    next.delete('action');
    setSearchParams(next, { replace: true });
  }, [searchParams, setSearchParams]);

  // Editor fields
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');

  const notesList = useMemo(() => {
    return data.notes || [];
  }, [data.notes]);

  const filteredNotes = useMemo(() => {
    if (!search.trim()) return notesList;
    const q = search.toLowerCase();
    return notesList.filter(
      (n) => n.title.toLowerCase().includes(q) || (n.content || '').toLowerCase().includes(q)
    );
  }, [notesList, search]);

  const {
    visibleItems: windowedNotes,
    hasMore: hasMoreNotes,
    sentinelRef: notesSentinelRef,
  } = useWindowedList(filteredNotes, search);

  const handleOpenNewNote = () => {
    triggerHaptic('light');
    setEditingNote(null);
    setTitle('');
    setContent('');
    setIsEditorOpen(true);
  };

  const handleOpenExistingNote = (note: NoteItem) => {
    triggerHaptic('selection');
    setEditingNote(note);
    setTitle(note.title);
    setContent(note.content || '');
    setIsEditorOpen(true);
  };

  const handleSaveNote = async () => {
    if (!title.trim() && !content.trim()) return;
    triggerHaptic('success');

    const nowIso = new Date().toISOString();
    const noteTitle = title.trim() || 'Untitled Note';
    const isEditing = Boolean(editingNote);
    let updatedList: NoteItem[];

    if (editingNote) {
      updatedList = (data.notes || []).map((n) =>
        n.id === editingNote.id
          ? { ...n, title: noteTitle, content, updatedAt: nowIso }
          : n
      );
    } else {
      const newNote: NoteItem = {
        id: `note_${Date.now()}`,
        title: noteTitle,
        content,
        pageView: 'white',
        monthKey: format(new Date(), 'yyyy-MM'),
        isArchived: false,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      updatedList = [newNote, ...(data.notes || [])];
    }

    await updateData({ notes: updatedList });
    setIsEditorOpen(false);
    if (isEditing) {
      showEditedFeedback({
        title: 'Note Updated',
        itemName: noteTitle,
        message: 'Changes saved to Notes & Ideas',
        section: 'notes',
      });
    } else {
      showSavedFeedback({
        title: 'Note Saved',
        itemName: noteTitle,
        message: 'Stored in Notes & Ideas',
        section: 'notes',
      });
    }
  };

  const handleDeleteNote = async (noteId: string) => {
    const target = (data.notes || []).find((n) => n.id === noteId);
    const confirmed = await confirmDelete({
      title: 'Delete Note?',
      itemName: target?.title || 'Untitled Note',
      message: 'This note will be permanently removed from Notes & Ideas.',
      section: 'notes',
      onConfirm: async () => {
        const updatedList = (data.notes || []).filter((n) => n.id !== noteId);
        await updateData({ notes: updatedList });
        setIsEditorOpen(false);
      },
    });
    if (confirmed) triggerHaptic('error');
  };

  return (
    <div className="w-full text-white selection:bg-white/20">
      <LargeTitleHeader
        title="Notes & Ideas"
        subtitle={`${notesList.length} notes stored · Fast search & markdown`}
        actions={
          <Button
            variant="glass"
            size="sm"
            onClick={handleOpenNewNote}
            icon={<Plus size={16} weight="bold" />}
          >
            New Note
          </Button>
        }
      />

      <div className="flex flex-col gap-3 pb-2">
        {/* Search Pill */}
        <SearchPill
          value={search}
          onChange={setSearch}
          placeholder="Search all notes..."
        />

        {/* Notes Grouped List */}
        {filteredNotes.length === 0 ? (
          <EmptyState
            icon={<NotePencil weight="bold" />}
            title="No Notes Found"
            description="Jot down concepts, ideas, meeting notes and project architectures."
            actionLabel="Create First Note"
            onAction={handleOpenNewNote}
          />
        ) : (
          <GroupedList header={`All Notes (${filteredNotes.length})`}>
            {windowedNotes.map((note) => (
              <div key={note.id} className="lifeos-window-row">
                <ListRow
                  icon={<NotePencil weight="bold" />}
                  title={note.title}
                  subtitle={
                    note.content
                      ? note.content.slice(0, 45).replace(/\n/g, ' ') + '...'
                      : 'No additional text'
                  }
                  trailing={
                    note.updatedAt ? format(new Date(note.updatedAt), 'MMM d') : undefined
                  }
                  showChevron
                  onClick={() => handleOpenExistingNote(note)}
                />
              </div>
            ))}
            {hasMoreNotes && <div ref={notesSentinelRef} className="h-4" aria-hidden="true" />}
          </GroupedList>
        )}
      </div>

      {/* Note Editor Sheet */}
      <Sheet
        isOpen={isEditorOpen}
        onClose={() => setIsEditorOpen(false)}
        detent="full"
        title={editingNote ? 'Edit Note' : 'New Note'}
        footer={
          <div className="flex items-center gap-3">
            {editingNote && (
              <Button
                variant="destructive"
                size="md"
                onClick={() => handleDeleteNote(editingNote.id)}
              >
                Delete
              </Button>
            )}
            <Button
              variant="prominent"
              className="flex-1 text-white font-bold"
              onClick={handleSaveNote}
            >
              Save Note
            </Button>
          </div>
        }
      >
        <div className="flex flex-col gap-4 py-1">
          <TextField
            placeholder="Note Title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="text-lg font-bold"
          />

          <textarea
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Type your note in Markdown or plain text..."
            rows={12}
            className="w-full min-h-[260px] glass-flat text-white p-4 rounded-[20px] text-[16px] placeholder-[rgba(235,235,245,0.40)] focus:outline-none resize-none leading-relaxed"
          />
        </div>
      </Sheet>
    </div>
  );
}
