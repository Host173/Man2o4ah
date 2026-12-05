'use client';

import { X } from 'lucide-react';
import { useId, useState, type KeyboardEvent } from 'react';
import { Icon } from '@/components/ui/icon';
import {
  MAX_TAGS,
  TAG_MAX_LENGTH,
  codePointLength,
  normalizeTag,
} from '@/lib/validation/blog';
import styles from './post-editor.module.css';

export type TagInputProps = {
  value: string[];
  onChange: (tags: string[]) => void;
  error?: string;
  disabled?: boolean;
};

export function TagInput({
  value,
  onChange,
  error,
  disabled = false,
}: TagInputProps) {
  const inputId = useId();
  const hintId = `${inputId}-hint`;
  const errorId = `${inputId}-error`;
  const [draft, setDraft] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState('');

  const displayError = localError ?? error;
  const describedBy = [hintId, displayError ? errorId : undefined]
    .filter(Boolean)
    .join(' ');

  const commitRaw = (rawInput: string) => {
    const parts = rawInput.split(',');
    let nextTags = [...value];
    let nextError: string | null = null;
    let nextAnnouncement = '';
    let changed = false;

    for (const part of parts) {
      const normalized = normalizeTag(part);
      if (!normalized) continue;

      if (codePointLength(normalized) > TAG_MAX_LENGTH) {
        nextError = `Each tag must be ${TAG_MAX_LENGTH} characters or fewer.`;
        nextAnnouncement = nextError;
        continue;
      }

      if (nextTags.includes(normalized)) {
        nextAnnouncement = `Tag "${normalized}" is already added.`;
        continue;
      }

      if (nextTags.length >= MAX_TAGS) {
        nextAnnouncement = `You can add up to ${MAX_TAGS} tags.`;
        nextError = nextAnnouncement;
        break;
      }

      nextTags = [...nextTags, normalized];
      changed = true;
      nextAnnouncement = `Added tag ${normalized}.`;
    }

    setLocalError(nextError);
    if (nextAnnouncement) {
      setAnnouncement(nextAnnouncement);
    }
    if (changed) {
      onChange(nextTags);
    }
    if (!nextError || changed) {
      setDraft('');
    }
  };

  const removeTag = (tagToRemove: string) => {
    if (disabled) return;
    const nextTags = value.filter((tag) => tag !== tagToRemove);
    onChange(nextTags);
    setLocalError(null);
    setAnnouncement(`Removed tag ${tagToRemove}.`);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter' || event.key === ',') {
      event.preventDefault();
      commitRaw(draft);
      return;
    }
    if (event.key === 'Backspace' && draft === '' && value.length > 0) {
      event.preventDefault();
      const last = value[value.length - 1];
      if (last !== undefined) {
        removeTag(last);
      }
    }
  };

  const handleChange = (nextValue: string) => {
    setLocalError(null);
    if (nextValue.includes(',')) {
      const lastComma = nextValue.lastIndexOf(',');
      const toCommit = nextValue.slice(0, lastComma);
      const remainder = nextValue.slice(lastComma + 1);
      commitRaw(toCommit);
      setDraft(remainder.trimStart());
      return;
    }
    setDraft(nextValue);
  };

  return (
    <div className={styles.fieldGroup}>
      <div className={styles.labelRow}>
        <label htmlFor={inputId} className="type-label">
          Tags
        </label>
        <span className={`${styles.counter} type-caption num`}>
          {value.length}/{MAX_TAGS}
        </span>
      </div>
      <p id={hintId} className={`${styles.hint} type-body-sm`}>
        Press Enter or comma to add up to {MAX_TAGS} tags (max {TAG_MAX_LENGTH}{' '}
        characters each).
      </p>

      {value.length > 0 && (
        <ul className={styles.tagList} aria-label="Selected tags">
          {value.map((tag) => (
            <li key={tag} className={styles.tagChip}>
              <span className="type-body-sm">{tag}</span>
              <button
                type="button"
                className={styles.tagRemove}
                aria-label={`Remove tag ${tag}`}
                onClick={() => removeTag(tag)}
                disabled={disabled}
              >
                <Icon icon={X} size={16} />
              </button>
            </li>
          ))}
        </ul>
      )}

      <input
        id={inputId}
        type="text"
        value={draft}
        disabled={disabled}
        onChange={(e) => handleChange(e.target.value)}
        onKeyDown={handleKeyDown}
        placeholder={
          value.length >= MAX_TAGS ? 'Maximum 5 tags reached' : 'e.g. cairo'
        }
        className={styles.tagInput}
        aria-invalid={displayError ? true : undefined}
        aria-describedby={describedBy || undefined}
      />

      {displayError && (
        <p
          id={errorId}
          role="alert"
          className={`${styles.errorText} type-body-sm`}
        >
          {displayError}
        </p>
      )}
      <p className="visually-hidden" aria-live="polite">
        {announcement}
      </p>
    </div>
  );
}
