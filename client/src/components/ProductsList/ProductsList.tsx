import { useEffect, useMemo, useState } from "react";
import styles from "./ProductsList.module.scss";
import { useLang } from "../../hooks/useLang";
import { useAppDispatch } from "../../store/store";
import {
  setAvailable,
  setCurrentPage,
  setRange,
} from "../../store/slices/filtersSlice";
import ProductCard from "../ProductCard/ProductCard";
import { useGetProductsQuery } from "../../api/api";
import { useFilters } from "../../hooks/useFilters";
import Pagination from "../Pagination/Pagination";
import Spinner from "../Spinner/Spinner";
import { useWindowWidth } from "../../hooks/useWindowWidth";

const PAGE_SIZE = 6;
function ProductsList() {
  const [sort, setSort] = useState("newest");
  const [view, setView] = useState<"grid" | "list">("grid");
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");

  const dispatch = useAppDispatch();
  const { t, lang } = useLang();
  const { currentPage, brandId, modelId, genId, rangeValue, available } =
    useFilters();
  const windowWidth = useWindowWidth();
  const { data, isLoading } = useGetProductsQuery({ page: 1, size: 500 });
  const items = data?.items ?? [];
  const maxPrice = Math.max(0, ...items.map((item) => item.price));
  useEffect(() => {
    if (maxPrice && rangeValue.max === 0)
      dispatch(setRange({ min: 0, max: maxPrice }));
  }, [maxPrice, rangeValue.max, dispatch]);
  useEffect(() => {
    if (windowWidth < 1000 && view !== "grid") setView("grid");
  }, [windowWidth, view]);
  const categories = useMemo(
    () =>
      [
        ...new Set(items.map((item) => item.category?.name).filter(Boolean)),
      ].sort(),
    [items],
  );
  const filtered = useMemo(() => {
    const term = search.trim().toLocaleLowerCase();
    const subset = items.filter((item) => {
      const fit =
        (!brandId || item.brand_id === brandId) &&
        (!modelId || item.model_id === modelId) &&
        (!genId || item.generation_id === genId);
      return (
        fit &&
        item.price >= rangeValue.min &&
        item.price <= (rangeValue.max || maxPrice) &&
        (available === 0 || item.available > 0) &&
        (!category || item.category?.name === category) &&
        (!term ||
          [
            item.name,
            item.code,
            item.oem_number,
            item.manufacturer,
            item.description,
          ].some((field) => field?.toLocaleLowerCase().includes(term)))
      );
    });
    return subset.sort((a, b) =>
      sort === "price-asc"
        ? a.price - b.price
        : sort === "price-desc"
          ? b.price - a.price
          : sort === "name"
            ? a.name.localeCompare(b.name, "ru")
            : b.id - a.id,
    );
  }, [
    items,
    brandId,
    modelId,
    genId,
    rangeValue,
    available,
    category,
    search,
    sort,
    maxPrice,
  ]);
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  useEffect(() => {
    if (currentPage > totalPages) dispatch(setCurrentPage(totalPages));
  }, [currentPage, totalPages, dispatch]);
  if (isLoading) return <Spinner />;
  return (
    <>
      <div className={styles.header__filters}>
        <label className={styles.catalogSearch}>
          <span>Поиск</span>
          <input
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              dispatch(setCurrentPage(1));
            }}
            placeholder="Название, артикул, OEM"
          />
        </label>
        <label className={styles.catalogSelect}>
          <span>Категория</span>
          <select
            value={category}
            onChange={(e) => {
              setCategory(e.target.value);
              dispatch(setCurrentPage(1));
            }}
          >
            <option value="">Все категории</option>
            {categories.map((name) => (
              <option key={name}>{name}</option>
            ))}
          </select>
        </label>
        <label className={styles.catalogSelect}>
          <span>Сортировка</span>
          <select value={sort} onChange={(e) => setSort(e.target.value)}>
            <option value="newest">Сначала новые</option>
            <option value="price-asc">Сначала дешевле</option>
            <option value="price-desc">Сначала дороже</option>
            <option value="name">По названию</option>
          </select>
        </label>
        <label className={styles.stockToggle}>
          <input
            type="checkbox"
            checked={available > 0}
            onChange={() => {
              dispatch(setAvailable(available ? 0 : 1));
              dispatch(setCurrentPage(1));
            }}
          />{" "}
          В наличии
        </label>
        {windowWidth >= 1000 && (
          <div className={styles.view}>
            <p>{t[lang].catalog.header_filters.view}:</p>
            <button
              onClick={() => setView("grid")}
              className={view === "grid" ? styles.active : ""}
            >
              ▦
            </button>
            <button
              onClick={() => setView("list")}
              className={view === "list" ? styles.active : ""}
            >
              ☰
            </button>
          </div>
        )}
      </div>
      <p className={styles.catalogCount}>Найдено товаров: {filtered.length}</p>
      <div
        className={`${styles.products} ${view === "list" ? styles.product__list : ""}`}
      >
        {filtered
          .slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE)
          .map((item) => (
            <ProductCard key={item.id} {...item} view={view} />
          ))}
        {!filtered.length && (
          <p>По выбранным условиям товары не найдены. Измените фильтры.</p>
        )}
      </div>
      <Pagination
        totalPages={filtered.length ? totalPages : undefined}
        currentPage={currentPage}
        setCurrentPage={(page) => dispatch(setCurrentPage(page))}
      />
    </>
  );
}
export default ProductsList;
