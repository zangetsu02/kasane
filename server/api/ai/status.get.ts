import { modelState } from '../../utils/fashion-model'
import { describeProgress } from '../../utils/queue'

export default defineEventHandler(() => ({ model: modelState(), describing: describeProgress() }))
