export interface MoodDefinition {
  id: string
  label: string
  description: string
  genres: string[]
  gradient: string
  accent: string
}

export const MOOD_DEFINITIONS: readonly MoodDefinition[] = [
  {
    id: 'happy',
    label: 'Happy',
    description: 'Uplifting pop, funk, and feel-good anthems',
    genres: ['pop', 'funk', 'disco', 'indie pop', 'soul'],
    gradient: 'from-amber-400/30 to-yellow-500/30',
    accent: '#fbbf24'
  },
  {
    id: 'sad',
    label: 'Sad',
    description: 'Reflective acoustic, blues, and melancholic ballads',
    genres: ['blues', 'acoustic', 'folk', 'ballad', 'sad'],
    gradient: 'from-slate-500/30 to-blue-800/30',
    accent: '#60a5fa'
  },
  {
    id: 'chill',
    label: 'Chill',
    description: 'Smooth jazz, R&B, lo-fi, and downtempo grooves',
    genres: ['jazz', 'r&b', 'soul', 'lo-fi', 'downtempo', 'chill'],
    gradient: 'from-purple-500/30 to-indigo-600/30',
    accent: '#a855f7'
  },
  {
    id: 'energetic',
    label: 'Energetic',
    description: 'Electronic, rock, and upbeat beats to power your day',
    genres: ['electronic', 'edm', 'dance', 'rock', 'metal', 'synthwave'],
    gradient: 'from-orange-500/30 to-rose-600/30',
    accent: '#f97316'
  },
  {
    id: 'romantic',
    label: 'Romantic',
    description: 'Warm soul, R&B, and intimate acoustic melodies',
    genres: ['r&b', 'soul', 'acoustic', 'jazz', 'romantic'],
    gradient: 'from-pink-500/30 to-rose-500/30',
    accent: '#ec4899'
  },
  {
    id: 'focus',
    label: 'Focus',
    description: 'Ambient, classical, and instrumental tracks for deep work',
    genres: ['ambient', 'classical', 'instrumental', 'lo-fi', 'study'],
    gradient: 'from-cyan-500/30 to-blue-600/30',
    accent: '#22d3ee'
  },
  {
    id: 'workout',
    label: 'Workout',
    description: 'Driving basslines and high-BPM rhythms',
    genres: ['hip-hop', 'rap', 'drum and bass', 'techno', 'house', 'trap'],
    gradient: 'from-emerald-500/30 to-teal-600/30',
    accent: '#10b981'
  },
  {
    id: 'sleep',
    label: 'Sleep',
    description: 'Soft ambient soundscapes and calm piano pieces',
    genres: ['ambient', 'piano', 'classical', 'sleep', 'meditation'],
    gradient: 'from-indigo-700/30 to-slate-900/40',
    accent: '#818cf8'
  },
  {
    id: 'party',
    label: 'Party',
    description: 'Dance, house, hip-hop, and high-energy club mixes',
    genres: ['dance', 'house', 'edm', 'hip-hop', 'pop', 'disco'],
    gradient: 'from-fuchsia-500/30 to-purple-600/30',
    accent: '#e879f9'
  }
]
