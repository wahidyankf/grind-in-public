// Types for the part of jsdom the integration tests use. jsdom ships none, and @types/jsdom is not a dependency here.
declare module "jsdom" {
  export class JSDOM {
    public constructor(html: string);
    public readonly window: { readonly document: Document };
  }
}
