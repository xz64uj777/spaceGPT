const publicAsset = (path: string) => `${import.meta.env.BASE_URL}${path}`
export const MODEL_URLS = Object.freeze({
  ship: publicAsset('models/crew_shuttle.glb'),
  astronaut: publicAsset('models/eva_astronaut.glb'),
})
export const FAVICON_URL = publicAsset('favicon.png')
