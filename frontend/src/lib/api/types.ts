import type { components } from './schema';

export type Schemas = components['schemas'];
export type Me = Schemas['MeDto'];
export type Role = Me['role'];
export type ModeratorOf = Schemas['ModeratorOfDto'];

/** The backend's list shape (api-contract.md §3). */
export type Paginated<T> = {
  items: T[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
};
