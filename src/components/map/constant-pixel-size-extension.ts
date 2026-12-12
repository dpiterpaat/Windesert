import { LayerExtension } from "@deck.gl/core";

/**
 * deck.gl "pixel" sizes are exact only at the screen center. In a tilted view, billboard
 * text far from the camera shrinks and text near the camera grows. This shader hook scales
 * the pixel offset by the vertex depth, so labels keep the same size everywhere (like the
 * map's own labels). Only for layers with `billboard: true`.
 */
export class ConstantPixelSizeExtension extends LayerExtension {
  static extensionName = "ConstantPixelSizeExtension";

  getShaders() {
    return {
      inject: {
        "vs:DECKGL_FILTER_SIZE": "size *= gl_Position.w / project.focalDistance;",
      },
    };
  }
}
