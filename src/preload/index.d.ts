import type { SposhifyApi } from './index'

declare global {
  interface Window {
    sposhify: SposhifyApi
  }
}

export {}
