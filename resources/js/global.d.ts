declare function route(name?: string, params?: any, absolute?: boolean, config?: any): string;

interface ImportMeta {
    readonly env: Record<string, string>;
    glob: (pattern: string) => Record<string, () => Promise<any>>;
}

declare module '@/Components/TextInput' {
    const Component: any;
    export default Component;
}
declare module '@/Components/InputLabel' {
    const Component: any;
    export default Component;
}
declare module '@/Components/InputError' {
    const Component: any;
    export default Component;
}
declare module '@/Components/DangerButton' {
    const Component: any;
    export default Component;
}
declare module '@/Components/SecondaryButton' {
    const Component: any;
    export default Component;
}
declare module '@/Components/PrimaryButton' {
    const Component: any;
    export default Component;
}
declare module '@/Components/Checkbox' {
    const Component: any;
    export default Component;
}
declare module '@/Components/NavLink' {
    const Component: any;
    export default Component;
}
declare module '@/Components/ResponsiveNavLink' {
    const Component: any;
    export default Component;
}
declare module '@/Components/ApplicationLogo' {
    const Component: any;
    export default Component;
}
