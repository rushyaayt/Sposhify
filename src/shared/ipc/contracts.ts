import { z } from 'zod'

export const FolderPathSchema = z.object({
  folderPath: z.string().min(1)
})

export const FolderIdSchema = z.object({
  folderId: z.string().min(1)
})

export const LibraryScanSchema = z
  .object({
    folderId: z.string().min(1).optional()
  })
  .optional()

export const LibraryQueryMoodSchema = z.object({
  genres: z.array(z.string().min(1)).min(1)
})

export const PlaylistCreateSchema = z.object({
  name: z.string().trim().min(1).max(120),
  description: z.string().max(1000).optional().default('')
})

export const PlaylistUpdateSchema = z.object({
  id: z.string().min(1),
  name: z.string().trim().min(1).max(120).optional(),
  description: z.string().max(1000).optional()
})

export const PlaylistIdSchema = z.object({
  id: z.string().min(1)
})

export const PlaylistAddTracksSchema = z.object({
  playlistId: z.string().min(1),
  trackIds: z.array(z.string().min(1)).min(1)
})

export const PlaylistRemoveTrackSchema = z.object({
  playlistId: z.string().min(1),
  trackId: z.string().min(1),
  position: z.number().int().nonnegative()
})

export const PlaylistReorderSchema = z.object({
  playlistId: z.string().min(1),
  fromIndex: z.number().int().nonnegative(),
  toIndex: z.number().int().nonnegative()
})

export const PlaylistSetArtworkSchema = z.object({
  playlistId: z.string().min(1),
  imagePath: z.string().min(1)
})

export const PlaylistExportSchema = z.object({
  playlistId: z.string().min(1),
  targetPath: z.string().min(1)
})

export const PlaylistImportFileSchema = z.object({
  filePath: z.string().min(1),
  name: z.string().trim().min(1).max(120).optional()
})

export const TrackIdSchema = z.object({
  trackId: z.string().min(1)
})

export const QueueSaveSchema = z.object({
  items: z.array(z.string()),
  shuffledIndexes: z.array(z.number().int().nonnegative()),
  currentIndex: z.number().int().min(-1),
  positionMs: z.number().nonnegative(),
  shuffleMode: z.enum(['none', 'track']),
  repeatMode: z.enum(['none', 'all', 'one'])
})

export const SettingsGetSchema = z.object({
  key: z.string().min(1)
})

export const SettingsSetSchema = z.object({
  key: z.string().min(1),
  value: z.unknown()
})

export const SettingsSetManySchema = z.object({
  entries: z.record(z.string().min(1), z.unknown())
})

export const StatsRecordPlaySchema = z.object({
  trackId: z.string().min(1),
  durationPlayedMs: z.number().nonnegative(),
  completed: z.boolean(),
  skipped: z.boolean()
})

export const SearchQuerySchema = z.object({
  query: z.string().max(200)
})
