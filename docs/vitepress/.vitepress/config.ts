import { defineConfig } from 'vitepress'
import typedocSidebar from "../api/typescript/typedoc-sidebar.json" with { type: "json" };

// https://vitepress.dev/reference/site-config
export default defineConfig({
    title: "touchgrass",
    description: "A lightweight app that helps you stop working when your workday is over.",
    lastUpdated: true,
    themeConfig: {
        // https://vitepress.dev/reference/default-theme-config
        search: {
            provider: "local"
        },

        nav: [
            { text: 'Home', link: '/' },
            { text: "Documentation", items: [
                { text: "TypeScript", link: "/api/typescript/" },
                { text: "Rust API", link: "/api/rust/touchgrass_lib/index.html", target: "_blank", rel: "noreferrer" },
            ] },
            { text: "Getting Started", link: "/getting-started" },
            { text: "Dev Env", link: "/development-environment" },
            { text: "Version Bump", link: "/version-bump" },
            { text: "Architecture", link: "/architecture" },
            { text: "Tech Stack", link: "/tech-stack/" },
            { text: "Project Structure", link: "/project-structure.md" },
            { text: "Tauri IPC", link: "/tauri-ipc" },
            { text: "Docs System", link: "/documentation-system" }
        ],

        sidebar: [
            {
                text: "Guide",
                items: [
                    { text: "Getting Started", link: "/getting-started" },
                    { text: "Dev Env", link: "/development-environment" },
                    { text: "Version Bump", link: "/version-bump" },
                    { text: "Documentation", items: [
                        { text: "TypeScript", link: "/api/typescript/", items: typedocSidebar },
                        { text: "Rust API", link: "/api/rust/touchgrass_lib/index.html", target: "_blank", rel: "noreferrer" },
                    ] },
                    { text: "Architecture", link: "/architecture" },
                    { text: "Project Structure", link: "/project-structure.md" },
                    { text: "Tauri IPC", link: "/tauri-ipc" },
                    { text: "Documentation System", link: "/documentation-system" }
                ]
            },
            {
                text: "Tech Stack",
                items: [
                    { text: "Overview", link: "/tech-stack/" },
                    { text: "Tauri", link: "/tech-stack/tauri" },
                    { text: "Svelte", link: "/tech-stack/svelte" },
                    { text: "Vite", link: "/tech-stack/vite" },
                    { text: "Rust", link: "/tech-stack/rust" }
                ]
            },
            {
                text: "Examples",
                collapsed: true,
                items: [
                    { text: "Markdown Examples", link: "/examples/markdown-examples" },
                    { text: "Runtime API Examples", link: "/examples/api-examples" }
                ]
            },
            {
                text: "Notes",
                collapsed: true,
                items: [
                    { text: "Generated App Comparison", link: "/notes/generated-app-comparison" },
                    { text: "Tauri Setup Log", link: "/notes/tauri-setup-log" },
                    { text: "State Lifecycle & Config Redesign", link: "/notes/state-lifecycle-redesign" },
                ]
            },
            { 
                text: "TODO",
                collapsed: true,
                link: "/todo"
            }
        ],

        socialLinks: [
            { icon: 'github', link: 'https://github.com/Purogurama-kun/touchgrass' }
        ]
    }
})
