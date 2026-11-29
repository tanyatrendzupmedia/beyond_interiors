import time1 from "../assets/images/about/story/time1.avif"
import time2 from "../assets/images/about/story/time2.avif"
import time3 from "../assets/images/about/story/time3.avif"
import founder1 from "../assets/images/about/founder/founder1.avif"
import founder2 from "../assets/images/about/founder/founder2.avif"
import founder3 from "../assets/images/about/founder/founder3.avif"
import installation1 from "../assets/images/about/installation/installation1.avif"
import installation2 from "../assets/images/about/installation/installation2.avif"

export const timelineMilestones = [
    {
        id: 1,
        year: "2024",
        title: "From Inspiration to White-Glove Installation",
        description:
            "Launched our integrated end-to-end installation network, pairing curated luxury furniture, lighting, and wall finishes with certified turnkey installation and real-time progress tracking.",
        image: time1,
        imageAlt: "Contemporary luxury living room with curved sofa and natural stone",
    },
    {
        id: 2,
        year: "2023",
        title: "Expanding Into Modular Kitchens & Architectural Finishes",
        description:
            "Introduced bespoke modular kitchens, fluted wall panels, SPC flooring, and designer wallpapers—bringing ten cohesive interior categories under one editorial platform.",
        image: time2,
        imageAlt: "Minimalist luxury kitchen and architectural interior finishes",
    },
    {
        id: 3,
        year: "2021",
        title: "The Foundation of Beyond Interiors",
        description:
            "Founded with a singular vision: to eliminate the gap between discovering refined interior pieces online and having them installed with architectural precision.",
        image: time3,
        imageAlt: "Warm ivory and walnut curated interior studio space",
    },
];

export const foundersData = [
    {
        id: 1,
        name: "Aarav Mehta",
        role: "Co-Founder & Principal Architect",
        image: founder1,
    },
    {
        id: 2,
        name: "Ananya Kapoor",
        role: "Co-Founder & Creative Director",
        image: founder2,
    },
    {
        id: 3,
        name: "Rohan Verma",
        role: "Co-Founder & Head of Installations",
        image: founder3,
    },
];

export const awardsData = [
    {
        id: 1,
        year: "2025",
        organization: "Architectural Digest",
        title: "Best Luxury Interior Platform",
        theme: "dark",
    },
    {
        id: 2,
        year: "2024",
        organization: "Elle Decor India",
        title: "Excellence in Craft & Finishes",
        theme: "stone",
    },
    {
        id: 3,
        year: "2024",
        organization: "Design & Living Awards",
        title: "Seamless Installation Experience",
        theme: "walnut",
    },
    {
        id: 4,
        year: "2023",
        organization: "GoodHomes Honors",
        title: "Curated Home Décor Brand",
        theme: "ivory",
    },
    {
        id: 5,
        year: "2022",
        organization: "IIID Design Excellence",
        title: "Emerging Interior Innovator",
        theme: "cream",
    },
];

export const oversightSlides = [
    {
        id: 1,
        title: "Installation & Site Oversight",
        description:
            "Every Beyond Interiors order is backed by our dedicated installation specialists. From certified technical preparation and precision measurements to final placement, our team manages every milestone so your space comes together effortlessly.",
        image: installation1,
        imageAlt: "Luxury interior installation oversight in a modern living room",
        primaryLink: { label: "Installation Services", to: "/services" },
        secondaryLink: { label: "Explore Collection", to: "/products" },
    },
    {
        id: 2,
        title: "Architectural Precision & Craft",
        description:
            "Whether fitting fluted marble wall panels, hanging bespoke chandeliers, or assembling modular kitchens, our admin-assigned professionals follow strict finishing standards with live installation status updates in your dashboard.",
        image: installation2,
        imageAlt: "Architectural interior craftsmanship and custom lighting",
        primaryLink: { label: "Track Installation", to: "/dashboard" },
        secondaryLink: { label: "View Categories", to: "/products" },
    },
];