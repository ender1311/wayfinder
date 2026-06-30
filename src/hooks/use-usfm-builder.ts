import { useState, useMemo } from 'react';

export interface UsfmState {
  selBook: string;
  selChapter: string;
  selFrom: string;
  selTo: string;
  liveUsfm: string;
  setSelBook: (v: string) => void;
  setSelChapter: (v: string) => void;
  setSelFrom: (v: string) => void;
  setSelTo: (v: string) => void;
  reset: () => void;
}

export function useUsfmBuilder(): UsfmState {
  const [selBook, setSelBook] = useState('');
  const [selChapter, setSelChapter] = useState('');
  const [selFrom, setSelFrom] = useState('');
  const [selTo, setSelTo] = useState('');

  const liveUsfm = useMemo(() => {
    if (!selBook && !selChapter && !selFrom && !selTo) {
      return '';
    }

    let passage = selBook;

    if (selChapter) {
      passage += `${passage ? '.' : ''}${selChapter}`;

      // Verse segment is only valid when a chapter is present. Without this
      // guard a stale selFrom with an empty chapter would emit "BOOK..verse"
      // (double-dot), producing a malformed USFM token in deeplinks/QR codes.
      if (selFrom || selTo) {
        passage += `.${selFrom}`;
      }

      if (selTo) {
        passage += `-${selTo}`;
      }
    }

    return passage;
  }, [selBook, selChapter, selFrom, selTo]);

  // Clearing verse-start must also clear verse-end (end requires start).
  const setSelFromGuarded = (v: string) => {
    setSelFrom(v);
    if (!v) setSelTo('');
  };

  // Clearing chapter must also clear verse selectors (they require a chapter).
  const setSelChapterGuarded = (v: string) => {
    setSelChapter(v);
    if (!v) {
      setSelFrom('');
      setSelTo('');
    }
  };

  return {
    selBook,
    selChapter,
    selFrom,
    selTo,
    liveUsfm,
    setSelBook,
    setSelChapter: setSelChapterGuarded,
    setSelFrom: setSelFromGuarded,
    setSelTo,
    reset: () => {
      setSelBook('');
      setSelChapter('');
      setSelFrom('');
      setSelTo('');
    },
  };
}
