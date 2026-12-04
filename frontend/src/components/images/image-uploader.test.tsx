import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import { ToastProvider } from '@/components/ui/toast';
import { ApiError } from '@/lib/api/errors';
import { ImageUploader, type ImageUploaderProps } from './image-uploader';

const user = userEvent.setup({ applyAccept: false });

/** A File whose reported size can be set without allocating it. */
const file = (name: string, type: string, size = 8) => {
  const f = new File([new Uint8Array(8)], name, { type });
  Object.defineProperty(f, 'size', { value: size });
  return f;
};
const png = (name: string) => file(name, 'image/png');

const existing = (n: number) =>
  Array.from({ length: n }, (_, i) => ({
    id: `img${i + 1}`,
    url: `/uploads/${i + 1}.png`,
    alt: `Photo ${i + 1}`,
  }));

function renderUploader(props: Partial<ImageUploaderProps> = {}) {
  const upload = vi.mocked(
    props.upload ??
      vi.fn<ImageUploaderProps['upload']>().mockResolvedValue(undefined),
  );
  const tree = (images: ImageUploaderProps['images']) => (
    <ToastProvider>
      <ImageUploader
        label="Hotel photos"
        upload={upload}
        {...props}
        images={images}
      />
    </ToastProvider>
  );
  const view = render(tree(props.images ?? []));
  const input =
    view.container.querySelector<HTMLInputElement>('input[type="file"]');
  if (!input) throw new Error('no file input');
  /** What the parent does after a refresh: pass the new saved list. */
  const setImages = (images: ImageUploaderProps['images']) =>
    view.rerender(tree(images));
  return { ...view, upload, input, setImages };
}

/** The inline problem list; the toast viewport has an alert region of its own. */
const problems = () => {
  const list = screen
    .getAllByRole('alert')
    .find((el) => el.querySelector('p') !== null);
  if (!list) throw new Error('no problem list');
  return list;
};

const zone = () => screen.getByRole('button', { name: /Hotel photos/ });

beforeEach(() => {
  // jsdom has no object URLs.
  URL.createObjectURL = vi.fn(() => 'blob:preview');
  URL.revokeObjectURL = vi.fn();
});
afterEach(() => vi.restoreAllMocks());

describe('ImageUploader', () => {
  it('has a focusable drop zone named by its label', async () => {
    renderUploader();
    expect(zone()).toHaveAttribute('tabindex', '0');
    expect(zone()).toHaveAccessibleName(/Hotel photos/);
    expect(screen.getByText(/Drag images here or/)).toBeInTheDocument();
    expect(zone()).toHaveAccessibleName(
      'Hotel photos: Drag images here or choose files JPG or PNG, up to 5 MB · 5 of 5 left',
    );
    await user.tab();
    expect(zone()).toHaveFocus();
  });

  it('rejects a gif and a 6 MB image with messages and never calls upload', async () => {
    const { input, upload } = renderUploader();
    await user.upload(input, [
      file('x.gif', 'image/gif'),
      file('big.jpg', 'image/jpeg', 6 * 1024 * 1024),
    ]);
    await screen.findByText("x.gif isn't a JPG or PNG image.");
    expect(
      within(problems()).getByText(
        'big.jpg is 6.0 MB; images can be at most 5 MB.',
      ),
    ).toBeVisible();
    expect(upload).not.toHaveBeenCalled();
  });

  it('rejects an image/png file named x.gif', async () => {
    const { input, upload } = renderUploader();
    await user.upload(input, file('x.gif', 'image/png'));
    await screen.findByText("x.gif isn't a JPG or PNG image.");
    expect(upload).not.toHaveBeenCalled();
  });

  it('uploads 3 files with 2 remaining as 2 uploads in order, plus a message', async () => {
    const { input, upload } = renderUploader({ images: existing(3) });
    await user.upload(input, [png('a.png'), png('b.png'), png('c.png')]);
    await waitFor(() => expect(upload).toHaveBeenCalledTimes(2));
    expect(upload.mock.calls.map(([f]) => (f as File).name)).toEqual([
      'a.png',
      'b.png',
    ]);
    expect(problems()).toHaveTextContent('You can add 2 more images.');
    await waitFor(() =>
      expect(screen.getByText('Uploaded b.png')).toBeInTheDocument(),
    );
  });

  it('uploads one file at a time', async () => {
    const resolvers: (() => void)[] = [];
    const upload = vi.fn(
      () => new Promise<void>((resolve) => resolvers.push(resolve)),
    );
    const { input } = renderUploader({ upload });
    await user.upload(input, [png('a.png'), png('b.png')]);
    await waitFor(() => expect(upload).toHaveBeenCalledTimes(1));
    expect(upload).toHaveBeenCalledTimes(1);
    resolvers[0]();
    await waitFor(() => expect(upload).toHaveBeenCalledTimes(2));
  });

  it('shows a progress bar that follows onProgress, then removes the tile', async () => {
    let report: (fraction: number) => void = () => {};
    let finish: () => void = () => {};
    const upload = vi.fn(
      (_file: File, onProgress: (f: number) => void) =>
        new Promise<void>((resolve) => {
          report = onProgress;
          finish = resolve;
        }),
    );
    const { input } = renderUploader({ upload });
    await user.upload(input, png('a.png'));
    const bar = await screen.findByRole('progressbar', {
      name: 'Uploading a.png',
    });
    await waitFor(() => expect(upload).toHaveBeenCalled());
    expect(bar).toHaveAttribute('aria-valuenow', '0');
    report(0.4);
    await waitFor(() => expect(bar).toHaveAttribute('aria-valuenow', '40'));
    report(1);
    await waitFor(() => expect(bar).toHaveAttribute('aria-valuenow', '100'));
    finish();
    await waitFor(() =>
      expect(screen.queryByRole('progressbar')).not.toBeInTheDocument(),
    );
    expect(screen.getByText('Uploaded a.png')).toBeInTheDocument();
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:preview');
  });

  it('shows the server message on failure; Retry uploads the file again', async () => {
    const upload = vi
      .fn()
      .mockRejectedValueOnce(
        new ApiError({
          statusCode: 400,
          code: 'VALIDATION_FAILED',
          message: 'Invalid image',
          details: [{ field: 'file', message: 'the file is empty' }],
        }),
      )
      .mockResolvedValue(undefined);
    const { input } = renderUploader({ upload });
    await user.upload(input, png('a.png'));
    expect(await screen.findByText('the file is empty')).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Retry a.png' }));
    await waitFor(() => expect(upload).toHaveBeenCalledTimes(2));
    await waitFor(() =>
      expect(screen.queryByText('the file is empty')).not.toBeInTheDocument(),
    );
    expect(screen.getByText('Uploaded a.png')).toBeInTheDocument();
  });

  it('Retry rechecks the limit: a failed tile cannot add a sixth image', async () => {
    const upload = vi
      .fn<ImageUploaderProps['upload']>()
      .mockRejectedValueOnce(new Error('boom'))
      .mockResolvedValue(undefined);
    const { input, setImages } = renderUploader({
      upload,
      images: existing(4),
    });
    await user.upload(input, png('a.png'));
    expect(
      await screen.findByText('The upload failed. Try again.'),
    ).toBeVisible();

    // Another file fills the fifth slot, and the parent shows it.
    await user.upload(input, png('b.png'));
    await waitFor(() => expect(upload).toHaveBeenCalledTimes(2));
    setImages(existing(5));
    await waitFor(() =>
      expect(zone()).toHaveAttribute('aria-disabled', 'true'),
    );

    await user.click(screen.getByRole('button', { name: 'Retry a.png' }));
    expect(upload).toHaveBeenCalledTimes(2);
    expect(problems()).toHaveTextContent(
      "a.png can't be retried: you've added the maximum of 5 images.",
    );
    // The failed tile stays, so it can still be removed.
    await user.click(screen.getByRole('button', { name: 'Remove a.png' }));
    expect(screen.queryByText('a.png')).not.toBeInTheDocument();
  });

  it('keeps a slot for a finished upload until the parent shows it', async () => {
    const upload = vi
      .fn<ImageUploaderProps['upload']>()
      .mockRejectedValueOnce(new Error('boom'))
      .mockResolvedValue(undefined);
    const { input, setImages } = renderUploader({
      upload,
      images: existing(4),
    });
    await user.upload(input, png('a.png'));
    await screen.findByText('The upload failed. Try again.');
    await user.upload(input, png('b.png'));
    await waitFor(() =>
      expect(screen.getByText('Uploaded b.png')).toBeInTheDocument(),
    );

    // The parent has not refreshed yet (still 4 images), but the fifth slot is taken.
    expect(zone()).toHaveAttribute('aria-disabled', 'true');
    await user.click(screen.getByRole('button', { name: 'Retry a.png' }));
    expect(upload).toHaveBeenCalledTimes(2);

    // After the refresh the count is the real one, and nothing is counted twice.
    setImages(existing(5));
    expect(zone()).toHaveAttribute('aria-disabled', 'true');
    setImages(existing(3));
    await waitFor(() => expect(zone()).not.toHaveAttribute('aria-disabled'));
  });

  it('counts an upload once when the parent shows it before the upload resolves', async () => {
    let finish: () => void = () => {};
    const upload = vi.fn<ImageUploaderProps['upload']>(
      () =>
        new Promise<void>((resolve) => {
          finish = resolve;
        }),
    );
    const { input, setImages } = renderUploader({
      upload,
      images: existing(3),
    });
    await user.upload(input, png('a.png'));
    await waitFor(() => expect(upload).toHaveBeenCalledTimes(1));

    // The parent refreshed and shows the fourth image before the upload callback returns.
    setImages(existing(4));
    finish();
    await waitFor(() =>
      expect(screen.getByText('Uploaded a.png')).toBeInTheDocument(),
    );

    // Four saved images: one slot is left, and it is not reserved twice.
    expect(zone()).not.toHaveAttribute('aria-disabled');
    expect(zone()).toHaveAccessibleName(/1 of 5 left/);
  });

  it('does not credit growth the uploader did not cause toward a later upload', async () => {
    const { input, setImages } = renderUploader({ images: existing(3) });
    setImages(existing(4)); // another part of the page added an image
    await user.upload(input, png('a.png'));
    await waitFor(() =>
      expect(screen.getByText('Uploaded a.png')).toBeInTheDocument(),
    );
    // The parent has not shown a.png yet: 4 saved + 1 finished = full.
    expect(zone()).toHaveAttribute('aria-disabled', 'true');
  });

  it('Retry still works while there is room', async () => {
    const upload = vi
      .fn<ImageUploaderProps['upload']>()
      .mockRejectedValueOnce(new Error('boom'))
      .mockResolvedValue(undefined);
    const { input } = renderUploader({ upload, images: existing(4) });
    await user.upload(input, png('a.png'));
    await screen.findByText('The upload failed. Try again.');
    await user.click(screen.getByRole('button', { name: 'Retry a.png' }));
    await waitFor(() => expect(upload).toHaveBeenCalledTimes(2));
  });

  it('Remove on a failed tile drops it without calling upload again', async () => {
    const upload = vi.fn().mockRejectedValue(new Error('boom'));
    const { input } = renderUploader({ upload });
    await user.upload(input, png('a.png'));
    expect(
      await screen.findByText('The upload failed. Try again.'),
    ).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Remove a.png' }));
    expect(screen.queryByText('a.png')).not.toBeInTheDocument();
    expect(upload).toHaveBeenCalledTimes(1);
  });

  it('removes an existing image after confirmation and shows a toast', async () => {
    const remove = vi.fn().mockResolvedValue(undefined);
    renderUploader({ images: existing(2), remove });
    await user.click(screen.getByRole('button', { name: 'Remove image 2' }));
    const dialog = screen.getByRole('dialog', { name: 'Remove this image?' });
    expect(remove).not.toHaveBeenCalled();
    await user.click(within(dialog).getByRole('button', { name: 'Remove' }));
    await waitFor(() => expect(remove).toHaveBeenCalledWith('img2'));
    expect(await screen.findByText('Image removed')).toBeVisible();
  });

  it('shows an error toast when removing fails', async () => {
    const remove = vi.fn().mockRejectedValue(
      new ApiError({
        statusCode: 404,
        code: 'NOT_FOUND',
        message: 'Image not found',
      }),
    );
    renderUploader({ images: existing(1), remove });
    await user.click(screen.getByRole('button', { name: 'Remove image 1' }));
    await user.click(
      within(screen.getByRole('dialog')).getByRole('button', {
        name: 'Remove',
      }),
    );
    expect(await screen.findByText('Image not found')).toBeVisible();
  });

  it('has no remove buttons without a remove callback', () => {
    renderUploader({ images: existing(2) });
    expect(screen.queryByRole('button', { name: /Remove image/ })).toBeNull();
  });

  it('disables the zone when the limit is reached', () => {
    renderUploader({ images: existing(5) });
    expect(zone()).toHaveAttribute('aria-disabled', 'true');
    expect(zone()).toHaveAttribute('tabindex', '-1');
    expect(zone()).toHaveAccessibleName(
      "Hotel photos: Image limit reached You've added the maximum of 5 images.",
    );
  });

  it('disables everything with the disabled prop', () => {
    renderUploader({ images: existing(1), remove: vi.fn(), disabled: true });
    expect(zone()).toHaveAttribute('aria-disabled', 'true');
    expect(
      screen.getByRole('button', { name: 'Remove image 1' }),
    ).toBeDisabled();
  });

  it('max=1 with an existing logo still accepts one file (replace)', async () => {
    const { input, upload } = renderUploader({
      label: 'Hotel photos',
      max: 1,
      images: existing(1),
    });
    expect(screen.getByText('Replace logo')).toBeInTheDocument();
    await user.upload(input, png('logo.png'));
    await waitFor(() => expect(upload).toHaveBeenCalledTimes(1));
  });

  it('max=1 without a logo says so', () => {
    renderUploader({ max: 1 });
    expect(screen.getByText('Drag a logo here or choose a file')).toBeVisible();
  });

  it('has no axe violations with problems and a failed tile showing', async () => {
    const upload = vi.fn().mockRejectedValue(new Error('boom'));
    const { input, container } = renderUploader({ upload });
    await user.upload(input, [file('x.gif', 'image/gif'), png('a.png')]);
    await screen.findByText('The upload failed. Try again.');
    expect(problems()).toHaveTextContent("x.gif isn't a JPG or PNG image.");
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has no axe violations', async () => {
    function Harness() {
      const [images] = useState(existing(2));
      return (
        <ToastProvider>
          <ImageUploader
            label="Hotel photos"
            images={images}
            upload={async () => {}}
            remove={async () => {}}
          />
        </ToastProvider>
      );
    }
    const { container } = render(<Harness />);
    expect(await axe(container)).toHaveNoViolations();
  });
});
