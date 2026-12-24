/**
 * What the server says went wrong, as stable codes instead of text: the app shows each one as
 * `errors.<code>` in the owner's language (app/utils/api.ts). Field errors and failed cutouts use them too.
 */
export const ERROR_CODES = [
  'invalidData', 'missingData', 'invalidSetting', 'invalidOutfit', 'garmentUnavailable', 'garmentWrongSlot',
  'garmentNotFound', 'outfitNotFound', 'occasionRequired', 'notReadyToConfirm', 'cannotRecut', 'categoryExists',
  'noFile', 'unsupportedFormat', 'fileTooLarge', 'cutoutFailed', 'processingFailed',
  'previewExpired', 'photoNotFound', 'importUnavailable', 'pageReadFailed', 'notAProduct',
  'typeRequired', 'unknownType', 'invalidColour', 'colourRequired', 'tooManyColours', 'weightsSum', 'styleRequired', 'seasonRequired', 'aiOff'
] as const
export type ErrorCode = typeof ERROR_CODES[number]
export const isErrorCode = (v: unknown): v is ErrorCode => ERROR_CODES.includes(v as ErrorCode)
