// A stand-in for Herdr's "gpui-kit" module: the view class and the plain elements
import { element } from "./elements.js";

export class View {}
export function div() {
  return element("div");
}
export function svg(path) {
  return element("svg", path);
}
export function image(path) {
  return element("image", path);
}
