import React, { useState, useEffect, useMemo, useCallback } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import {
  Search,
  SlidersHorizontal,
  Heart,
  Filter,
  Loader2,
  X,
} from "lucide-react";

import { getPublicProducts } from "../../api/productApi.js";
import { getPublicCategories, getPublicSubcategories } from "../../api/categoryApi.js";
import { useWishlist, useCart } from "../../context/CartWishlistContext.jsx";

import {
  CURATED_CATALOG_PRODUCTS,
  CATEGORIES,
  CATEGORY_SUBCATEGORY_MAP,
} from "../../data/productsData.js";

export const SAMPLE_PRODUCTS = CURATED_CATALOG_PRODUCTS;

// ======================================================
// HELPER: COLOUR NAME TO HEX VALUE
// ======================================================

const getColorValue = (color = "") => {
  const trimmed = color.trim();
  if (!trimmed) return "#D8D2C8";
  if (/^(#|rgb|hsl)/i.test(trimmed)) return trimmed;

  const colors = {
    "hazelnut tan": "#B6805C",
    tan: "#C19A6B",
    cream: "#E8DFD2",
    beige: "#D6C2A5",
    ivory: "#F4F0E6",
    white: "#F8F8F5",
    black: "#252525",
    walnut: "#795438",
    teak: "#8B5A2B",
    brown: "#8B5E3C",
    espresso: "#3B271E",
    taupe: "#A39589",
    grey: "#929292",
    gray: "#929292",
    stone: "#A8A29E",
    green: "#68745A",
    sage: "#9CAF88",
    olive: "#77734B",
    emerald: "#2E5A4C",
    blue: "#526D83",
    navy: "#1F2A44",
    oak: "#B88C5B",
    gold: "#C5A45D",
    champagne: "#DFCFB8",
    charcoal: "#414141",
    terracotta: "#A73D4D",
    burgundy: "#722F37",
  };

  return colors[trimmed.toLowerCase()] || "#D8D2C8";
};

// ======================================================
// PRODUCT CARD (MATCHING REFERENCE DESIGN + THEME)
// ======================================================

const ProductCard = ({ product, isInWishlist, toggleWishlist }) => {
  const navigate = useNavigate();
  const { addToCart } = useCart();

  // Default to lowest-priced in-stock variant (or first variant)
  const defaultVariant = useMemo(() => {
    const variants = product.variants || [];
    if (variants.length === 0) return null;
    const inStock = variants.filter((v) => Number(v.stockQuantity) > 0);
    const pool = inStock.length > 0 ? inStock : variants;
    return pool.reduce(
      (min, v) => (Number(v.price) < Number(min.price) ? v : min),
      pool[0]
    );
  }, [product.variants]);

  const [hoveredVariant, setHoveredVariant] = useState(null);
  const activeVariant = hoveredVariant || defaultVariant;

  const displayPrice =
    Number(activeVariant?.price) || Number(product.basePrice) || 0;
  const displayMrp = Number(activeVariant?.mrp) || 0;
  const discountPercent =
    displayMrp > displayPrice
      ? Math.round(((displayMrp - displayPrice) / displayMrp) * 100)
      : 0;

  // Unique color variants (preserving the actual variant object for navigation)
  const colorVariants = useMemo(() => {
    const map = new Map();
    (product.variants || []).forEach((variant) => {
      if (variant.color && variant.color.trim()) {
        const key = variant.color.trim().toLowerCase();
        if (!map.has(key)) {
          map.set(key, variant);
        }
      }
    });
    return Array.from(map.values());
  }, [product.variants]);

  const inWishlist = isInWishlist(product._id);
  const isAvailable = Number(product.totalStock ?? 0) > 0;

  const isNewArrival = useMemo(() => {
    if (product.isNewArrival) return true;
    if (!product.createdAt) return false;
    const days =
      (Date.now() - new Date(product.createdAt).getTime()) /
      (1000 * 60 * 60 * 24);
    return days <= 30;
  }, [product.isNewArrival, product.createdAt]);

  const badgeText = !isAvailable
    ? "Out of Stock"
    : product.isFeatured
      ? "Featured"
      : isNewArrival
        ? "New Arrivals"
        : null;

  const subtitle =
    product.subcategory?.name ||
    product.category?.name ||
    "Beyond Interiors";

  const productImage =
    product.images?.[0] ||
    "https://images.unsplash.com/photo-1555041469-a586c61ea9bc?auto=format&fit=crop&w=1000&q=80";

  const productDetailUrl = activeVariant?._id
    ? `/products/${product._id}?variant=${activeVariant._id}`
    : `/products/${product._id}`;

  const handleVariantClick = (e, variant) => {
    e.preventDefault();
    e.stopPropagation();
    navigate(`/products/${product._id}?variant=${variant._id}`, {
      state: { selectedVariantId: variant._id },
    });
  };

  const handleBuyNow = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isAvailable) return;
    addToCart(product, activeVariant || {}, 1, false);
    navigate("/cart");
  };

  return (
    <article className="group flex flex-col min-w-0 bg-[#FAF8F5] transition-all duration-300">
      {/* ================= PRODUCT IMAGE ================= */}
      <div className="relative aspect-[4/4.2] w-full overflow-hidden bg-stone-200">
        <Link
          to={productDetailUrl}
          state={{ selectedVariantId: activeVariant?._id }}
          className="block w-full h-full"
        >
          <img
            src={productImage}
            alt={product.name}
            loading="lazy"
            className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
          />
        </Link>

        {/* TOP-LEFT BADGE */}
        {badgeText && (
          <span
            className={`absolute top-3 left-3 px-3 py-1 text-xs font-medium tracking-wide text-[#FAF8F5] shadow-sm ${!isAvailable ? "bg-stone-800" : "bg-[#A73D4D]"
              }`}
          >
            {badgeText}
          </span>
        )}

        {/* TOP-RIGHT WISHLIST BUTTON */}
        <button
          type="button"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            toggleWishlist(product);
          }}
          aria-label={inWishlist ? "Remove from wishlist" : "Add to wishlist"}
          title={inWishlist ? "Remove from wishlist" : "Add to wishlist"}
          className="absolute top-3 right-3 w-8 h-8 rounded-full bg-[#FAF8F5]/80 backdrop-blur-xs flex items-center justify-center text-stone-800 hover:bg-[#FAF8F5] hover:text-[#A73D4D] transition-colors cursor-pointer"
        >
          <Heart
            size={18}
            strokeWidth={1.7}
            className={inWishlist ? "fill-[#A73D4D] text-[#A73D4D]" : ""}
          />
        </button>

        {/* BUY NOW BUTTON (ABSOLUTE OVER IMAGE ON CARD HOVER) */}
        <div className="absolute inset-x-3 bottom-3 opacity-0 translate-y-2 pointer-events-none group-hover:opacity-100 group-hover:translate-y-0 group-hover:pointer-events-auto transition-all duration-300 z-10">
          <button
            type="button"
            onClick={handleBuyNow}
            disabled={!isAvailable}
            className="w-full py-2.5 px-4 rounded-full bg-stone-900/95 hover:bg-[#A73D4D] text-white text-xs font-semibold tracking-wider uppercase shadow-md flex items-center justify-center gap-2 backdrop-blur-xs transition-colors cursor-pointer disabled:bg-stone-600 disabled:cursor-not-allowed"
          >
            <span>{isAvailable ? "Buy Now" : "Out of Stock"}</span>
          </button>
        </div>
      </div>

      {/* ================= PRODUCT DETAILS ================= */}
      <div className="px-1 pt-3 pb-2 flex flex-col flex-1">
        {/* CATEGORY / BRAND */}
        <p className="text-xs font-normal tracking-wide text-stone-500">
          {subtitle}
        </p>

        {/* PRODUCT NAME */}
        <Link
          to={productDetailUrl}
          state={{ selectedVariantId: activeVariant?._id }}
        >
          <h3 className="mt-1 text-[15px] font-medium leading-snug text-stone-900 line-clamp-2 min-h-[2.5rem] group-hover:text-[#A73D4D] transition-colors">
            {product.name}
            {activeVariant?.color ? ` in ${activeVariant.color}` : ""}
          </h3>
        </Link>

        {/* PRICE, MRP & DISCOUNT */}
        <div className="mt-2 flex flex-wrap items-baseline gap-2">
          <span className="text-base font-bold text-stone-900">
            ₹{displayPrice.toLocaleString("en-IN")}
          </span>

          {displayMrp > displayPrice && (
            <span className="text-sm text-stone-400 line-through">
              ₹{displayMrp.toLocaleString("en-IN")}
            </span>
          )}

          {discountPercent > 0 && (
            <span className="text-sm font-semibold text-[#A73D4D]">
              {discountPercent}% OFF
            </span>
          )}
        </div>

        {/* CLICKABLE VARIANT COLOR SWATCHES */}
        {colorVariants.length > 0 && (
          <div className="mt-2.5 flex items-center gap-2">
            {colorVariants.slice(0, 5).map((variant) => {
              const isSelected = activeVariant?._id === variant._id;
              const isOutOfStock = Number(variant.stockQuantity) <= 0;

              return (
                <button
                  key={variant._id || variant.sku}
                  type="button"
                  title={`${variant.color}${variant.size ? ` • ${variant.size}` : ""
                    }${isOutOfStock ? " (Out of Stock)" : ""}`}
                  onMouseEnter={() => setHoveredVariant(variant)}
                  onMouseLeave={() => setHoveredVariant(null)}
                  onClick={(e) => handleVariantClick(e, variant)}
                  className={`relative w-5 h-5 rounded-full border transition-transform hover:scale-110 cursor-pointer ${isSelected
                    ? "border-stone-400 ring-2 ring-[#A73D4D] ring-offset-2 ring-offset-[#FAF8F5]"
                    : "border-stone-300"
                    } ${isOutOfStock ? "opacity-45" : ""}`}
                  style={{
                    backgroundColor: getColorValue(variant.color),
                  }}
                >
                  {isOutOfStock && (
                    <span className="absolute inset-0 flex items-center justify-center">
                      <span className="w-full h-[1.5px] -rotate-45 bg-stone-700" />
                    </span>
                  )}
                </button>
              );
            })}

            {colorVariants.length > 5 && (
              <span className="text-xs font-medium text-stone-500">
                +{colorVariants.length - 5}
              </span>
            )}
          </div>
        )}
      </div>
    </article>
  );
};

// ======================================================
// PRODUCT LISTING PAGE
// ======================================================

const ProductListing = () => {
  const [searchParams, setSearchParams] = useSearchParams();

  const urlCategory = searchParams.get("category");
  const urlSubcategory = searchParams.get("subcategory");
  const urlSearch = searchParams.get("search") || "";
  const urlOffers = searchParams.get("filter") === "offers";

  // ================= DATA & PAGINATION STATE =================

  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);

  const [currentPage, setCurrentPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [hasMore, setHasMore] = useState(false);

  // ================= FILTER & SEARCH STATE =================

  const [searchTerm, setSearchTerm] = useState(urlSearch);
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [selectedSubcategory, setSelectedSubcategory] = useState("All");

  const [sortBy, setSortBy] = useState("featured");
  const [priceFilter, setPriceFilter] = useState("all");

  // Dynamic Categories and Subcategories loaded from MongoDB with offline fallback
  const [categoriesList, setCategoriesList] = useState(CATEGORIES);
  const [categorySubMap, setCategorySubMap] = useState(CATEGORY_SUBCATEGORY_MAP);

  useEffect(() => {
    let isMounted = true;
    const loadDynamicCategoriesData = async () => {
      try {
        const [catRes, subRes] = await Promise.all([
          getPublicCategories({ status: "active" }),
          getPublicSubcategories({ status: "active" }),
        ]);

        const remoteCats = catRes?.data?.categories || catRes?.categories || [];
        const remoteSubs = subRes?.data?.subcategories || subRes?.subcategories || [];

        if (isMounted && remoteCats.length > 0) {
          const catNames = ["All", ...remoteCats.map((c) => c.name)];
          setCategoriesList(catNames);

          const subMap = {};
          remoteCats.forEach((cat) => {
            const matchingSubs = remoteSubs.filter((sub) => {
              const pId = typeof sub.category === "object" ? sub.category?._id : sub.category;
              const pName = typeof sub.category === "object" ? sub.category?.name : null;
              return (
                (cat._id && pId && String(pId) === String(cat._id)) ||
                (pName && pName.toLowerCase() === cat.name.toLowerCase())
              );
            });

            if (matchingSubs.length > 0) {
              subMap[cat.name] = matchingSubs.map((s) => s.name);
            } else if (CATEGORY_SUBCATEGORY_MAP[cat.name]) {
              subMap[cat.name] = CATEGORY_SUBCATEGORY_MAP[cat.name];
            } else {
              subMap[cat.name] = [];
            }
          });
          setCategorySubMap(subMap);
        }
      } catch (err) {
        console.warn("Dynamic category filter load fallback:", err);
      }
    };

    loadDynamicCategoriesData();
    return () => {
      isMounted = false;
    };
  }, []);

  // ================= WISHLIST =================

  const { isInWishlist, toggleWishlist } = useWishlist();

  // ======================================================
  // SYNC CATEGORY FROM URL
  // ======================================================

  useEffect(() => {
    if (urlCategory) {
      const normalizeSlug = (str) =>
        str
          .normalize("NFD")
          .replace(/[\u0300-\u036f]/g, "")
          .toLowerCase()
          .replace(/&/g, "")
          .replace(/\band\b/g, "")
          .replace(/\s+/g, "-")
          .replace(/--+/g, "-")
          .replace(/^-+|-+$/g, "");

      const targetSlug = normalizeSlug(urlCategory);
      const match = categoriesList.find((category) => {
        return (
          normalizeSlug(category) === targetSlug ||
          category.toLowerCase() === urlCategory.toLowerCase()
        );
      });

      setSelectedCategory(match || "All");
    } else {
      setSelectedCategory("All");
    }
  }, [urlCategory, categoriesList]);

  // ======================================================
  // SYNC SUBCATEGORY FROM URL
  // ======================================================

  useEffect(() => {
    setSelectedSubcategory(urlSubcategory || "All");
  }, [urlSubcategory]);

  // ======================================================
  // SYNC SEARCH FROM URL
  // ======================================================

  useEffect(() => {
    setSearchTerm(urlSearch);
  }, [urlSearch]);

  // ======================================================
  // VISIBLE SUBCATEGORIES
  // ======================================================

  const visibleSubcategories = useMemo(() => {
    if (selectedCategory === "All") {
      return Object.values(categorySubMap).flat();
    }

    return categorySubMap[selectedCategory] || [];
  }, [selectedCategory, categorySubMap]);

  // ======================================================
  // SERVER-SIDE PRODUCT FETCHER
  // ======================================================

  const fetchProducts = useCallback(
    async (pageToFetch = 1, append = false) => {
      if (append) {
        setLoadingMore(true);
      } else {
        setLoading(true);
      }

      try {
        const params = {
          page: pageToFetch,
          limit: 30,
          search: searchTerm.trim() || undefined,
          category: selectedCategory !== "All" ? selectedCategory : undefined,
          subcategory:
            selectedSubcategory !== "All" ? selectedSubcategory : undefined,
          sortBy,
          priceFilter: priceFilter !== "all" ? priceFilter : undefined,
          isFeatured: urlOffers ? true : undefined,
        };

        const res = await getPublicProducts(params);

        const fetchedProducts = res?.data?.products || [];
        const pagination = res?.data?.pagination || {};

        if (append) {
          setProducts((previousProducts) => {
            const existingIds = new Set(
              previousProducts.map((product) => product._id)
            );
            const freshItems = fetchedProducts.filter(
              (product) => !existingIds.has(product._id)
            );
            return [...previousProducts, ...freshItems];
          });
        } else {
          setProducts(fetchedProducts);
        }

        setCurrentPage(pageToFetch);
        setHasMore(pagination.hasMore ?? false);
        setTotalCount(pagination.total ?? fetchedProducts.length);
      } catch (error) {
        console.error("Failed to load products from server:", error);

        if (!append) {
          const fallbackProducts = CURATED_CATALOG_PRODUCTS.slice(0, 30);
          setProducts(fallbackProducts);
          setTotalCount(CURATED_CATALOG_PRODUCTS.length);
          setHasMore(CURATED_CATALOG_PRODUCTS.length > 30);
        }
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [
      selectedCategory,
      selectedSubcategory,
      searchTerm,
      sortBy,
      priceFilter,
      urlOffers,
    ]
  );

  // ======================================================
  // FETCH PRODUCTS WHEN FILTERS CHANGE
  // ======================================================

  useEffect(() => {
    fetchProducts(1, false);
  }, [fetchProducts]);

  // ======================================================
  // LOAD MORE
  // ======================================================

  const handleLoadMore = () => {
    if (loadingMore || !hasMore) return;
    fetchProducts(currentPage + 1, true);
  };

  // ======================================================
  // CATEGORY SELECTION
  // ======================================================

  const handleCategorySelect = (category) => {
    setSelectedCategory(category);
    setSelectedSubcategory("All");

    const newParams = new URLSearchParams(searchParams);

    if (category === "All") {
      newParams.delete("category");
    } else {
      newParams.set(
        "category",
        category
          .toLowerCase()
          .replace(/&/g, "")
          .replace(/\s+/g, "-")
          .replace(/--+/g, "-")
      );
    }

    newParams.delete("subcategory");
    setSearchParams(newParams);
  };

  // ======================================================
  // SUBCATEGORY SELECTION
  // ======================================================

  const handleSubcategorySelect = (subcategory) => {
    setSelectedSubcategory(subcategory);

    const newParams = new URLSearchParams(searchParams);

    if (subcategory === "All") {
      newParams.delete("subcategory");
    } else {
      newParams.set("subcategory", subcategory);
    }

    setSearchParams(newParams);
  };

  // ======================================================
  // RESET FILTERS
  // ======================================================

  const handleResetFilters = () => {
    setSelectedCategory("All");
    setSelectedSubcategory("All");
    setSearchTerm("");
    setPriceFilter("all");
    setSortBy("featured");

    const newParams = new URLSearchParams(searchParams);

    newParams.delete("category");
    newParams.delete("subcategory");
    newParams.delete("search");
    newParams.delete("filter");

    setSearchParams(newParams);
  };

  // ======================================================
  // UI
  // ======================================================

  return (
    <div className="bg-[#FAF8F5] font-sans text-stone-900 flex flex-col flex-1">
      {/* ==================================================
          HEADER
      ================================================== */}

      <header className="max-w-[1520px] mx-auto w-full px-4 sm:px-6 lg:px-8 pt-6 sm:pt-8 pb-4">
        {/* TITLE & PRODUCT COUNT */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-stone-200/80 pb-6">
          <div>
            <h1 className="font-serif text-3xl sm:text-5xl font-bold tracking-tight text-stone-900">
              {selectedCategory === "All"
                ? "Architectural Furnishings & Products"
                : `${selectedCategory} Collection`}
            </h1>

            {selectedSubcategory !== "All" && (
              <p className="text-xs font-mono text-[#A73D4D] font-semibold mt-1">
                Subcategory: {selectedSubcategory}
              </p>
            )}
          </div>

          <div className="flex items-center gap-3 text-xs font-mono text-stone-500">
            <span>SHOWING</span>
            <span className="font-bold text-stone-900 bg-stone-200/70 px-2.5 py-1 rounded">
              {products.length} OF {totalCount} PRODUCTS
            </span>
          </div>
        </div>

        {/* SEARCH & FILTER CONTROLS */}
        <div className="py-6 flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-4">
          {/* SEARCH */}
          <div className="relative flex-1 max-w-lg">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400" />
            <input
              type="text"
              value={searchTerm}
              onChange={(event) => setSearchTerm(event.target.value)}
              placeholder="Search by piece name, material, or SKU..."
              className="w-full pl-10 pr-9 py-2.5 bg-white border border-stone-200 rounded-full text-xs sm:text-sm text-stone-900 placeholder-stone-400 focus:outline-none focus:border-[#A73D4D] transition-colors"
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm("")}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-700 cursor-pointer"
                aria-label="Clear search"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* PRICE & SORT */}
          <div className="flex flex-wrap items-center gap-3">
            {/* PRICE FILTER */}
            <div className="flex items-center gap-1.5 text-xs text-stone-600 bg-white px-3 py-2 rounded-full border border-stone-200">
              <span className="font-bold">Price:</span>
              <select
                value={priceFilter}
                onChange={(event) => setPriceFilter(event.target.value)}
                className="bg-transparent border-none text-xs text-stone-900 font-semibold focus:outline-none cursor-pointer"
              >
                <option value="all">All Prices</option>
                <option value="under-35k">Under ₹35,000</option>
                <option value="35k-50k">₹35,000 – ₹50,000</option>
                <option value="above-50k">Above ₹50,000</option>
              </select>
            </div>

            {/* SORT */}
            <div className="flex items-center gap-1.5 text-xs text-stone-600 bg-white px-3 py-2 rounded-full border border-stone-200">
              <SlidersHorizontal className="w-3.5 h-3.5 text-stone-500" />
              <span className="font-bold">Sort:</span>
              <select
                value={sortBy}
                onChange={(event) => setSortBy(event.target.value)}
                className="bg-transparent border-none text-xs text-stone-900 font-semibold focus:outline-none cursor-pointer"
              >
                <option value="featured">Curated & Featured</option>
                <option value="price-asc">Price: Low to High</option>
                <option value="price-desc">Price: High to Low</option>
                <option value="name-asc">Name: A to Z</option>
              </select>
            </div>
          </div>
        </div>

        {/* CATEGORY FILTER */}
        <div className="flex items-center gap-2 overflow-x-auto pb-3 no-scrollbar scroll-smooth [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <button
            type="button"
            onClick={() => handleCategorySelect("All")}
            className={`px-4 py-2 rounded-full text-xs font-semibold whitespace-nowrap transition-all duration-200 cursor-pointer ${selectedCategory === "All"
              ? "bg-stone-900 text-white"
              : "bg-stone-200/70 text-stone-700 hover:bg-stone-200"
              }`}
          >
            All Products
          </button>

          {categoriesList
            .filter((c) => c !== "All")
            .map((category) => {
              const isSelected =
                selectedCategory.toLowerCase() === category.toLowerCase();

              return (
                <button
                  type="button"
                  key={category}
                  onClick={() => handleCategorySelect(category)}
                  className={`px-4 py-2 rounded-full text-xs font-semibold whitespace-nowrap transition-all duration-200 cursor-pointer ${isSelected
                    ? "bg-stone-900 text-white"
                    : "bg-stone-200/70 text-stone-700 hover:bg-stone-200"
                    }`}
                >
                  {category}
                </button>
              );
            })}
        </div>

        {/* SUBCATEGORY FILTER */}
        <div className="pt-2 pb-3 border-t border-stone-200/70 flex items-center gap-2 overflow-x-auto no-scrollbar scroll-smooth [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <div className="shrink-0 flex items-center gap-1 text-[11px] font-mono uppercase text-stone-400 font-semibold pr-1">
            <Filter className="w-3 h-3" />
            <span>Subcategory:</span>
          </div>

          <button
            type="button"
            onClick={() => handleSubcategorySelect("All")}
            className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-all duration-200 cursor-pointer ${selectedSubcategory === "All"
              ? "bg-[#A73D4D] text-[#FAF8F5] font-bold"
              : "bg-white text-stone-600 hover:bg-stone-100 border border-stone-200"
              }`}
          >
            All Subcategories
          </button>

          {visibleSubcategories.map((subcategory) => {
            const isSelected =
              selectedSubcategory.toLowerCase() === subcategory.toLowerCase();

            return (
              <button
                type="button"
                key={subcategory}
                onClick={() => handleSubcategorySelect(subcategory)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-all duration-200 cursor-pointer ${isSelected
                  ? "bg-[#A73D4D] text-[#FAF8F5] font-bold"
                  : "bg-white text-stone-600 hover:bg-stone-100 border border-stone-200"
                  }`}
              >
                {subcategory}
              </button>
            );
          })}
        </div>
      </header>

      {/* ==================================================
          PRODUCT GRID
      ================================================== */}

      <main className="max-w-[1520px] mx-auto w-full px-4 sm:px-6 lg:px-8 py-8 flex-1">
        {loading && products.length === 0 ? (
          <div className="py-24 flex flex-col items-center justify-center gap-3">
            <Loader2 className="w-8 h-8 animate-spin text-[#A73D4D]" />
            <p className="text-xs font-mono text-stone-500">
              Loading architectural products...
            </p>
          </div>
        ) : products.length === 0 ? (
          <div className="py-24 text-center space-y-4 max-w-md mx-auto">
            <div className="w-16 h-16 rounded-full bg-stone-200/70 flex items-center justify-center mx-auto text-stone-400">
              <Search className="w-8 h-8" />
            </div>

            <h3 className="font-serif text-xl font-bold text-stone-900">
              No matching products found
            </h3>

            <p className="text-xs text-stone-500 leading-relaxed">
              We couldn't find any products matching your current filters. Try
              selecting another category or resetting your filters.
            </p>

            <button
              type="button"
              onClick={handleResetFilters}
              className="px-5 py-2.5 rounded-full bg-stone-900 text-white text-xs font-semibold hover:bg-[#A73D4D] transition-colors cursor-pointer"
            >
              Reset All Filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-x-5 sm:gap-x-6 lg:gap-x-7 gap-y-10">
            {products.map((product) => (
              <ProductCard
                key={product._id}
                product={product}
                isInWishlist={isInWishlist}
                toggleWishlist={toggleWishlist}
              />
            ))}
          </div>
        )}

        {/* ==================================================
            SERVER-SIDE PAGINATION
        ================================================== */}

        {products.length > 0 && (
          <div className="mt-16 pt-8 border-t border-stone-200/80 flex flex-col items-center justify-center space-y-4">
            <p className="text-xs font-mono text-stone-500">
              Showing{" "}
              <strong className="text-stone-900">{products.length}</strong> of{" "}
              <strong className="text-stone-900">{totalCount}</strong> Products
            </p>

            <div className="w-64 sm:w-80 h-1.5 bg-stone-200 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-stone-800 to-[#A73D4D] transition-all duration-500"
                style={{
                  width: `${Math.min(
                    100,
                    Math.round((products.length / Math.max(1, totalCount)) * 100)
                  )}%`,
                }}
              />
            </div>

            {hasMore ? (
              <button
                type="button"
                onClick={handleLoadMore}
                disabled={loadingMore}
                className="mt-2 px-8 py-3.5 bg-stone-900 hover:bg-[#A73D4D] text-white font-semibold text-xs tracking-wider uppercase flex items-center gap-2 transition-all duration-200 hover:scale-105 active:scale-95 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {loadingMore && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>
                  {loadingMore ? "Loading more products" : "Show More"}
                </span>
              </button>
            ) : (
              <p className="text-xs text-stone-400 font-serif italic mt-2">
                All {totalCount} matching products loaded.
              </p>
            )}
          </div>
        )}
      </main>
    </div>
  );
};

export default ProductListing;