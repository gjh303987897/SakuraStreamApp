import { useEffect, useState } from 'react';
import type { Platform } from '../types';
import { api } from '../lib/api';

export function useCoverUrl(platform: Platform, videoVid: string, enabled = true) {
  const [url, setUrl] = useState('');

  useEffect(() => {
    let alive = true;
    let objectUrl = '';
    if (!enabled || !videoVid) {
      setUrl('');
      return undefined;
    }
    api
      .coverBlobURL(platform, videoVid)
      .then((next) => {
        objectUrl = next;
        if (alive) {
          setUrl(next);
        } else {
          URL.revokeObjectURL(next);
        }
      })
      .catch(() => {
        if (alive) {
          setUrl('');
        }
      });
    return () => {
      alive = false;
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [platform, videoVid, enabled]);

  return url;
}

