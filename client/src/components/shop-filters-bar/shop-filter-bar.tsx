import { Box, RangeInput, Select, SelectMultiple, Text, TextInput, ResponsiveContext } from "grommet";
import { ui } from "../../helpers/theme";
import ActionButton from "../../features/landingPage/components/ActionButton";
import { useContext, useEffect, useMemo, useState } from "react";
import {
    fetchAllProducts,
    fetchFilteredProducts
} from "../../store/products/productsThunks";
import { useAppDispatch, useAppSelector } from "../../store/hooks";
import {
    selectAllProducts,
    selectCatalogPriceMax,
    selectCatalogPriceMin,
    selectProductsLoading
} from "../../store/products/productsSlice";

const onSaleOptions = ["Any", "On Sale", "Not On Sale"];

function ShopFilterBar() {
    const isMobile = useContext(ResponsiveContext) === "small";
    const dispatch = useAppDispatch();
    const products = useAppSelector(selectAllProducts);
    const catalogPriceMin = useAppSelector(selectCatalogPriceMin);
    const catalogPriceMax = useAppSelector(selectCatalogPriceMax);
    const loading = useAppSelector(selectProductsLoading);

    const [showFilters, setShowFilters] = useState(false);
    const [searchTerm, setSearchTerm] = useState("");
    const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
    const [selectedOnSale, setSelectedOnSale] = useState<string>("Any");

    const domainMin = catalogPriceMin;
    const domainMax = catalogPriceMax;

    const clamp = (value: number, min: number, max: number) =>
        Math.min(max, Math.max(min, value));

    const [priceMin, setPriceMin] = useState(0);
    const [priceMax, setPriceMax] = useState(0);

    const categories = useMemo(
        () =>
            Array.from(
                new Set(products.map((product) => product.category).filter(Boolean))
            ).sort((a, b) => a.localeCompare(b)),
        [products]
    );

    useEffect(() => {
        setPriceMin((currentMin) => {
            const clampedMin = clamp(currentMin, domainMin, domainMax);
            return clampedMin;
        });

        // Max should always default to the latest max value from products.
        setPriceMax(domainMax);
    }, [domainMin, domainMax]);

    useEffect(() => {
        if (priceMin > priceMax) {
            setPriceMax(priceMin);
        }
    }, [priceMin, priceMax]);

    const boundedPriceMin = clamp(priceMin, domainMin, domainMax);
    const boundedPriceMax = clamp(Math.max(priceMax, boundedPriceMin), domainMin, domainMax);

    const handleApplyFilters = () => {
        const filters: Record<string, string> = { is_live: "true" };

        if (selectedCategories.length) {
            filters.category = selectedCategories.join(",");
        }

        if (selectedOnSale === "On Sale") {
            filters.on_sale = "true";
        }

        if (selectedOnSale === "Not On Sale") {
            filters.on_sale = "false";
        }

        if (searchTerm.trim()) {
            filters.product_name = searchTerm.trim();
        }

        if (boundedPriceMin > domainMin) {
            filters.price_min = String(boundedPriceMin);
        }

        if (boundedPriceMax < domainMax) {
            filters.price_max = String(boundedPriceMax);
        }

        dispatch(fetchFilteredProducts(filters));
    };

    const handleResetFilters = () => {
        setSearchTerm("");
        setSelectedCategories([]);
        setSelectedOnSale("Any");
        setPriceMin(domainMin);
        setPriceMax(domainMax);
        dispatch(fetchAllProducts());
    };

    return (
        <Box
            pad={isMobile ? "small" : "medium"}
            background="white"
            round="xsmall"
            border={{ color: ui.line, size: "xsmall" }}
            gap="small"
        >
            <Box direction="row" gap={isMobile ? "12px" : "small"} wrap align="center" style={isMobile ? { rowGap: "12px" } : undefined}>
                <Box flex={isMobile ? false : true} basis={isMobile ? "100%" : undefined}>
                    <TextInput
                        aria-label="Search for a product"
                        placeholder="Search for a product"
                        value={searchTerm}
                        onChange={(event) => setSearchTerm(event.target.value)}
                        onKeyDown={(event) => {
                            if (event.key === "Enter") {
                                handleApplyFilters();
                            }
                        }}
                    />
                </Box>
                <ActionButton fixed label="Search" onClick={() => handleApplyFilters()} disabled={loading} />
                <ActionButton fixed label={showFilters ? "Hide Filters" : "Show Filters"} secondary aria-expanded={showFilters} aria-controls="shop-filters" onClick={() => setShowFilters((prev) => !prev)} />
                {!isMobile && <ActionButton fixed label="Apply Filters" onClick={() => handleApplyFilters()} disabled={loading} />}
                {!isMobile && <ActionButton fixed label="Reset" secondary onClick={handleResetFilters} disabled={loading} />}
            </Box>

            {showFilters && (
                <Box
                    id="shop-filters"
                    pad="small"
                    round="xsmall"
                    background={ui.sand}
                    direction="row"
                    gap="small"
                    wrap
                >
                    <Box width={isMobile ? "100%" : "medium"}>
                        <SelectMultiple
                            placeholder="Category"
                            options={categories}
                            value={selectedCategories}
                            onChange={({ value }) => setSelectedCategories(value as string[])}
                        />
                    </Box>

                    <Box width={isMobile ? "100%" : "medium"} gap="xsmall">
                        <Text size="small">Min Price: £{boundedPriceMin}</Text>
                        <RangeInput
                            key={`min-${domainMin}-${boundedPriceMax}`}
                            min={domainMin}
                            max={boundedPriceMax}
                            step={1}
                            value={boundedPriceMin}
                            onChange={(event) => {
                                const nextValue = Number(event.target.value);
                                setPriceMin(clamp(nextValue, domainMin, boundedPriceMax));
                            }}
                        />
                        <Text size="small">Max Price: £{boundedPriceMax}</Text>
                        <RangeInput
                            key={`max-${boundedPriceMin}-${domainMax}`}
                            min={boundedPriceMin}
                            max={domainMax}
                            step={1}
                            value={boundedPriceMax}
                            onChange={(event) => {
                                const nextValue = Number(event.target.value);
                                setPriceMax(clamp(nextValue, boundedPriceMin, domainMax));
                            }}
                        />
                    </Box>

                    <Box width={isMobile ? "100%" : "small"}>
                        <Select
                            placeholder="On Sale"
                            options={onSaleOptions}
                            value={selectedOnSale}
                            onChange={({ option }) => setSelectedOnSale(option as string)}
                        />
                    </Box>
                    {isMobile && (
                        <Box direction="row" gap="small" wrap>
                            <ActionButton label="Apply Filters" onClick={() => { handleApplyFilters(); setShowFilters(false); }} disabled={loading} />
                            <ActionButton label="Reset" secondary onClick={handleResetFilters} disabled={loading} />
                        </Box>
                    )}
                </Box>
            )}
        </Box>
    );
}

export default ShopFilterBar;