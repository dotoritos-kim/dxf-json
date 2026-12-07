import type { Point2D } from '../../../types/shared.ts';
import type { CommonDXFObject } from '../types.ts';
import { ImageResolutionUnits } from './consts.ts';

export interface ImageDefDXFObject extends CommonDXFObject {
  /** Group 330 (soft pointer): IMAGEDEF_REACTOR object, read after the owner 330 */
  imageDefReactorIdSoft?: string;
  /** Group 90: class version (0) */
  version?: number;
  subclassMarker: 'AcDbRasterImageDef';
  fileName: string;
  size: Point2D;
  sizeOfOnePixel: Point2D;
  isLoaded: number;
  resolutionUnits: number;
}

export { ImageResolutionUnits };