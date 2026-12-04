'use client';

import { useRouter } from 'next/navigation';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { ImageGallery } from '@/components/images/image-gallery';
import { ImageUploader } from '@/components/images/image-uploader';
import { Button } from '@/components/ui/button';
import { ErrorBanner } from '@/components/ui/error-banner';
import { SelectField } from '@/components/ui/select-field';
import { TextArea } from '@/components/ui/text-area';
import { TextField } from '@/components/ui/text-field';
import { useToast } from '@/components/ui/toast';
import { apiFetch } from '@/lib/api/client';
import { isApiError } from '@/lib/api/errors';
import type { Schemas } from '@/lib/api/types';
import { uploadFile } from '@/lib/api/upload';
import {
  hotelProfilePayload,
  hotelProfileSchema,
  hotelProfileValues,
  type HotelProfileValues,
} from '@/lib/validation/hotel-profile';
import styles from './profile.module.css';

const fields = [
  'name',
  'address',
  'cityId',
  'description',
  'starRating',
  'amenities',
] as const;

export function HotelProfileForm({
  hotel,
  cities,
}: {
  hotel: Schemas['HotelProfileResponseDto'];
  cities: Schemas['CityResponseDto'][];
}) {
  const router = useRouter();
  const toast = useToast();
  const {
    register,
    handleSubmit,
    reset,
    setError,
    clearErrors,
    control,
    formState: { errors, isSubmitting },
  } = useForm<HotelProfileValues>({
    resolver: zodResolver(hotelProfileSchema),
    defaultValues: hotelProfileValues(hotel),
  });
  const cityId = useWatch({ control, name: 'cityId' });
  const selectedCity = cities.find((city) => city._id === cityId);
  const base = `/hotels/${encodeURIComponent(hotel._id)}`;
  const images = hotel.photos.map((photo, index) => ({
    id: photo._id,
    url: photo.url,
    alt: `Hotel photo ${index + 1}`,
  }));

  const save = handleSubmit(async (values) => {
    clearErrors('root');
    try {
      const saved = await apiFetch<Schemas['HotelProfileResponseDto']>(base, {
        method: 'PATCH',
        json: hotelProfilePayload(values),
      });
      reset(hotelProfileValues(saved));
      toast.success('Hotel profile saved');
      router.refresh();
    } catch (error) {
      if (isApiError(error)) {
        const messages = error.fieldErrors();
        for (const field of fields) {
          if (messages[field])
            setError(
              field,
              { type: 'server', message: messages[field] },
              { shouldFocus: true },
            );
        }
      }
      setError('root', {
        message: isApiError(error)
          ? error.message
          : "We couldn't save your hotel profile. Try again.",
      });
    }
  });

  const upload = async (file: File, onProgress: (fraction: number) => void) => {
    await uploadFile<Schemas['HotelProfileResponseDto']>(
      `${base}/photos`,
      file,
      { onProgress },
    );
    router.refresh();
  };
  const remove = async (id: string) => {
    await apiFetch<void>(`${base}/photos/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    router.refresh();
  };

  return (
    <div className={styles.stack}>
      <section className={styles.box} aria-labelledby="hotel-details-title">
        <h2 id="hotel-details-title" className="type-box-title">
          Hotel details
        </h2>
        <p className={styles.description}>
          Keep the information guests see up to date.
        </p>
        <form onSubmit={save} noValidate aria-label="Hotel details">
          <fieldset className={styles.fields} disabled={isSubmitting}>
            <legend className="visually-hidden">Edit hotel details</legend>
            <TextField
              label="Hotel name"
              required
              maxLength={150}
              error={errors.name?.message}
              {...register('name')}
            />
            <TextField
              label="Address"
              required
              maxLength={300}
              error={errors.address?.message}
              {...register('address')}
            />
            <div className={styles.row}>
              <SelectField
                label="City"
                required
                options={[
                  { value: '', label: 'Choose a city', disabled: true },
                  ...cities.map((city) => ({
                    value: city._id,
                    label: `${city.name} (${city.countryCode})`,
                  })),
                ]}
                error={errors.cityId?.message}
                {...register('cityId')}
              />
              <TextField
                label="Country code"
                readOnly
                value={selectedCity?.countryCode ?? hotel.countryCode}
                hint="Set automatically from the city."
              />
            </div>
            <TextArea
              label="Description"
              maxLength={5000}
              rows={5}
              error={errors.description?.message}
              {...register('description')}
            />
            <SelectField
              label="Star rating"
              options={[
                {
                  value: '',
                  label: 'Not set',
                  disabled: hotel.starRating !== undefined,
                },
                ...[1, 2, 3, 4, 5].map((stars) => ({
                  value: String(stars),
                  label: `${stars} ${stars === 1 ? 'star' : 'stars'}`,
                })),
              ]}
              error={errors.starRating?.message}
              {...register('starRating')}
            />
            <TextArea
              label="Amenities"
              hint="One amenity per line, up to 50 characters each. No duplicates."
              error={errors.amenities?.message}
              {...register('amenities')}
            />
          </fieldset>
          {errors.root?.message && (
            <div className={styles.problem}>
              <ErrorBanner message={errors.root.message} />
            </div>
          )}
          <div className={styles.actions}>
            <Button type="submit" variant="primary" loading={isSubmitting}>
              Save changes
            </Button>
          </div>
        </form>
      </section>
      <section className={styles.box} aria-labelledby="hotel-photos-title">
        <h2 id="hotel-photos-title" className="type-box-title">
          Hotel photos
        </h2>
        <p className={styles.description}>
          Add up to five JPG or PNG photos. Photos are saved separately from
          hotel details.
        </p>
        <ImageUploader
          label="Hotel photos"
          images={images}
          max={5}
          upload={upload}
          remove={remove}
        />
        <ImageGallery images={images} label="Hotel photo preview" />
      </section>
    </div>
  );
}
