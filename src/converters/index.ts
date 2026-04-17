import { registry } from './registry'
import { videoConverter, audioConverter } from './ffmpeg'
import { imageConverter } from './image'
import { dataConverter } from './data'

registry.register(videoConverter)
registry.register(audioConverter)
registry.register(imageConverter)
registry.register(dataConverter)

export { registry }
export type { Converter, ConverterOption } from './registry'
