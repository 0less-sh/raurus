declare module "*.css?raw" {
    const content: string;
    export default content;
}

declare module "*?inline-bundle" {
    const content: string;
    export default content;
}
