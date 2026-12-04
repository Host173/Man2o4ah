'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { ImageGallery } from '@/components/images/image-gallery';
import { ImageUploader } from '@/components/images/image-uploader';
import { apiFetch } from '@/lib/api/client';
import { uploadFile } from '@/lib/api/upload';
import styles from '../page.module.css';

type DemoImage = { id: string; url: string; alt: string };

const FAKE_STEPS = 5;
const FAKE_STEP_MS = 250;

export function ImagesDemo({
  postId,
  images,
}: {
  postId: string;
  images: DemoImage[];
}) {
  const router = useRouter();
  const [logo, setLogo] = useState<DemoImage[]>([]);

  const upload = async (file: File, onProgress: (f: number) => void) => {
    await uploadFile(`/posts/${postId}/images`, file, { onProgress });
    router.refresh();
  };

  const remove = async (imageId: string) => {
    await apiFetch(`/posts/${postId}/images/${imageId}`, { method: 'DELETE' });
    router.refresh();
  };

  // Local only: a timer reports progress so the single-image (logo) mode can be seen.
  const fakeUpload = async (file: File, onProgress: (f: number) => void) => {
    for (let step = 1; step <= FAKE_STEPS; step += 1) {
      await new Promise((resolve) => window.setTimeout(resolve, FAKE_STEP_MS));
      onProgress(step / FAKE_STEPS);
    }
    setLogo([
      { id: 'local-logo', url: URL.createObjectURL(file), alt: 'Sample logo' },
    ]);
  };

  return (
    <div className={styles.stack}>
      <section aria-labelledby="img-uploader-title" className={styles.section}>
        <h2 id="img-uploader-title" className="type-section-title">
          Post images
        </h2>
        <ImageUploader
          label="Post images"
          images={images}
          upload={upload}
          remove={remove}
        />
      </section>

      <section aria-labelledby="img-gallery-title" className={styles.section}>
        <h2 id="img-gallery-title" className="type-section-title">
          Gallery
        </h2>
        <ImageGallery images={images} label="Post gallery" />
      </section>

      <section aria-labelledby="img-logo-title" className={styles.section}>
        <h2 id="img-logo-title" className="type-section-title">
          Single image (logo mode, local only)
        </h2>
        <ImageUploader
          label="Airline logo"
          max={1}
          images={logo}
          upload={fakeUpload}
        />
      </section>
    </div>
  );
}
