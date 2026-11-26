import { useEffect } from "react";
import { useLang } from "../../hooks/useLang";
import FilterSelect from "../FilterSelect/FilterSelect";
import styles from "./Filters.module.scss";
import { useAppDispatch, useAppSelector } from "../../store/store";
import {
  brandChange,
  genChange,
  getBrands,
  modelChange,
  setAvailable,
  setCurrentPage,
  setRange,
} from "../../store/slices/filtersSlice";
import { useFilters } from "../../hooks/useFilters";
import ParamsSelect from "../ParamsSelect/ParamsSelect";

function Filters() {
  const dispatch = useAppDispatch();
  const { t, lang } = useLang();
  const { brands, models, gens, rangeValue, modelId, brandId } =
    useFilters();
  const available = useAppSelector((state) => state.filters.available);

  useEffect(() => {
    dispatch(getBrands());
  }, []);

  return (
    <div className={styles.sidebar}>
      <FilterSelect
        autoOpen={false}
        title={t[lang].filters.brand}
        data={brands}
        allBtnText={t[lang].filters.all_brands}
        onChange={(id) => {
          dispatch(brandChange(id));
          dispatch(modelChange(0));
          dispatch(genChange(0));
          dispatch(setCurrentPage(1));
        }}
      />
      <FilterSelect
        autoOpen={!!brandId}
        title={t[lang].filters.model}
        data={models}
        allBtnText={t[lang].filters.all_models}
        onChange={(id) => {
          dispatch(modelChange(id));
          dispatch(genChange(0));
          dispatch(setCurrentPage(1));
        }}
      />
      <FilterSelect
        autoOpen={!!modelId}
        title={t[lang].filters.gen}
        data={gens}
        allBtnText={t[lang].filters.all_gen}
        onChange={(id) => {
          dispatch(genChange(id));
          dispatch(setCurrentPage(1));
        }}
      />

      <div className={styles.params}>
        <div className={styles.params__title}>ПОДБОР ПАРАМЕТРОВ</div>
        <ParamsSelect title="ЦЕНА">
          <div className={styles.range}>
            <div className={styles.range__row}>
              <input
                type="number"
                value={rangeValue.min}
                onChange={(e) =>
                  (dispatch(setRange({ ...rangeValue, min: +e.target.value })), dispatch(setCurrentPage(1)))
                }
                placeholder="от"
              />
              <input
                type="number"
                value={rangeValue.max}
                onChange={(e) =>
                  (dispatch(setRange({ ...rangeValue, max: +e.target.value })), dispatch(setCurrentPage(1)))
                }
                placeholder="до"
              />
            </div>
          </div>
        </ParamsSelect>
        <ParamsSelect title="СТАТУС">
          <div className={styles.status__col}>
            <div className={styles.status__item}>
              <label className={styles.stockFilter}>
                <input
                  type="checkbox"
                  checked={available > 0}
                  onChange={() => {
                    dispatch(setAvailable(available > 0 ? 0 : 1));
                    dispatch(setCurrentPage(1));
                  }}
                />
                <span>в наличии</span>
              </label>
            </div>
          </div>
        </ParamsSelect>
        <div className={styles.params__footer}>
          Подберём аккумулятор и масло конкретно на ваш автомобиль. Цель нашего
          магазина - предложение широкого ассортимента товаров.
        </div>
      </div>
    </div>
  );
}

export default Filters;
