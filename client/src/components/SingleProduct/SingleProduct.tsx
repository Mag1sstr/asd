import styles from "./SingleProduct.module.scss";
import { useState, type FormEvent } from "react";
import {
  useCreateReviewMutation,
  useGetReviewCheckQuery,
  useGetReviewsQuery,
  useGetSingleProductQuery,
} from "../../api/api";
import { useParams } from "react-router-dom";
import { useLang } from "../../hooks/useLang";
import { formatPrice } from "../../utils/formatPrice";
import Spinner from "../Spinner/Spinner";
import Counter from "../Counter/Counter";
import { useAuth } from "../../hooks/useAuth";
import Button from "../Button/Button";
import Pagination from "../Pagination/Pagination";
import { useModals } from "../../hooks/useModals";
import { useAppDispatch } from "../../store/store";
import {
  setProductCount,
  setProductId,
} from "../../store/slices/selectProductSlice";
import { toast } from "react-toastify";
import prodImg from "../../assets/products/product.png";
import { mediaUrl } from "../../utils/mediaUrl";

function SingleProduct() {
  const dispatch = useAppDispatch();
  const { user } = useAuth();
  const { id } = useParams();
  const { data, isFetching } = useGetSingleProductQuery(id!);
  const { data: comments } = useGetReviewsQuery(id!);
  const { data: isReview } = useGetReviewCheckQuery(id!, { skip: !user });

  const [createNewReview] = useCreateReviewMutation();

  const { t, lang } = useLang();
  const { setOpenLoginModal, setOpenAddProduct } = useModals();

  const [currImage, setCurrImage] = useState(0);
  const [count, setCount] = useState(0);
  const [reviewValue, setReviewValue] = useState("");
  const images = data?.image_url ? [mediaUrl(data.image_url)] : [prodImg];

  const handleNextImage = () => {
    setCurrImage((prev) => (prev < images.length - 1 ? prev + 1 : prev));
  };

  const handlePrevImage = () => {
    setCurrImage((prev) => (prev > 0 ? prev - 1 : prev));
  };
  const handleAddToCart = () => {
    if (data && data.available > 0) {
      dispatch(setProductCount(count === 0 ? 1 : count));
      dispatch(setProductId({ id: data.id, name: data.name }));
      setOpenAddProduct(true);
    } else {
      toast.error(t[lang].toast.not_available);
    }
  };
  const handleCreateReview = (e: FormEvent) => {
    e.preventDefault();
    if (reviewValue.length > 10) {
      createNewReview({ product_id: id!, review: reviewValue });
      toast.success(t[lang].toast.review_send);
    } else {
      toast.error(t[lang].toast.review_err);
    }
  };

  const [currentPage, setCurrentPage] = useState(1);
  const PAGE_SIZE = 5;
  const totalPages = comments && Math.ceil(comments?.length / PAGE_SIZE);

  const firstIndex = currentPage * PAGE_SIZE - PAGE_SIZE;
  const endIndex = firstIndex + PAGE_SIZE;

  if (data?.available === 0) {
    return (
      <div
        style={{
          padding: 40,
          backgroundImage: "url(/none.png)",
          paddingTop: 109,
        }}
      >
        <h1 style={{ fontSize: "32px", fontWeight: "medium", maxWidth: 400 }}>
          В ДАННЫЙ МОМЕНТ ТОВАР ОТСУТСТВУЕТ
        </h1>
        <div></div>
      </div>
    );
  }

  return (
    <section className={styles.wrapper}>
      {isFetching ? (
        <Spinner />
      ) : (
        <>
          <div className={styles.product}>
            <div className={styles.product__row}>
              <div className={styles.image}>
                {images.map((image, i) => (
                  <img
                    key={image}
                    className={currImage === i ? styles.active : ""}
                    src={image}
                    alt="image"
                  />
                ))}
              </div>
              <div className={styles.info}>
                <h3 className={styles.title}>{data?.name}</h3>
                {(data?.available ?? 0) > 0 ? (
                  <p className={styles.available}>
                    {t[lang].filters.available}
                  </p>
                ) : (
                  <p className={`${styles.available} ${styles.not}`}>
                    {t[lang].filters.not_available}
                  </p>
                )}
                <ul className={styles.details}>
                  <li>
                    <p className={styles.item}>
                      {t[lang].filters.brand}: <span>{data?.brand.name}</span>
                    </p>
                  </li>
                  <li>
                    <p className={styles.item}>
                      {t[lang].filters.model}: <span>{data?.model.name}</span>
                    </p>
                  </li>
                  <li>
                    <p className={styles.item}>
                      {t[lang].filters.gen}:{" "}
                      <span>{data?.generation.name}</span>
                    </p>
                  </li>
                </ul>
                {data && (
                  <p className={styles.price}>{formatPrice(data.price)} тг.</p>
                )}
                <p className={styles.desc}>{data?.description}</p>
              </div>
            </div>
            <div className={styles.footer}>
              <div className={styles.switch}>
                <button onClick={handlePrevImage} disabled={currImage === 0}>
                  <svg
                    width="40"
                    height="40"
                    viewBox="0 0 40 40"
                    fill="none"
                    xmlns="http://www.w3.org/2000/svg"
                  >
                    <rect
                      x="-2"
                      y="2"
                      width="36"
                      height="36"
                      transform="matrix(-1 0 0 1 36 0)"
                      stroke="#C53720"
                      strokeWidth="4"
                    />
                    <path
                      d="M15.3845 9.23077L24.6152 20L15.3845 30.7692"
                      stroke="#C53720"
                      strokeWidth="4"
                    />
                  </svg>
                </button>
                <button
                  onClick={handleNextImage}
                  disabled={currImage === images.length - 1}
                >
                  <svg
                    width="40"
                    height="40"
                    viewBox="0 0 40 40"
                    fill="none"
                    xmlns="http://www.w3.org/2000/svg"
                  >
                    <rect
                      x="-2"
                      y="2"
                      width="36"
                      height="36"
                      transform="matrix(-1 0 0 1 36 0)"
                      stroke="#C53720"
                      strokeWidth="4"
                    />
                    <path
                      d="M15.3845 9.23077L24.6152 20L15.3845 30.7692"
                      stroke="#C53720"
                      strokeWidth="4"
                    />
                  </svg>
                </button>
              </div>
              <div className={styles.buttons}>
                <Counter count={count} setCount={setCount} />
                <button onClick={handleAddToCart} className={styles.add}>
                  <p>в корзину</p>
                  <span></span>
                  <svg
                    width="21"
                    height="20"
                    viewBox="0 0 21 20"
                    fill="none"
                    xmlns="http://www.w3.org/2000/svg"
                  >
                    <path
                      d="M20 1L17.1035 11H4"
                      stroke="#C53720"
                      strokeWidth="2"
                    />
                    <path d="M5 0L5 11.6667" stroke="#C53720" strokeWidth="2" />
                    <path d="M5 1L0 1" stroke="#C53720" strokeWidth="2" />
                    <circle
                      cx="14.4002"
                      cy="16.8"
                      r="2.2"
                      stroke="#C53720"
                      strokeWidth="2"
                    />
                    <circle
                      cx="7.2"
                      cy="16.8"
                      r="2.2"
                      stroke="#C53720"
                      strokeWidth="2"
                    />
                    <path d="M9 3L15 3" stroke="#C53720" strokeWidth="2" />
                    <path
                      d="M12 6V-1.78814e-07"
                      stroke="#C53720"
                      strokeWidth="2"
                    />
                  </svg>
                </button>
              </div>
            </div>
          </div>

          <section className={styles.reviewSection}>
            <h2 className={styles.reviewTitle}>Комментарии</h2>
            {user ? (
              isReview ? (
                <p className={styles.reviewAuthNotice}>Спасибо за ваш отзыв!</p>
              ) : (
                <form
                  onSubmit={handleCreateReview}
                  className={styles.reviewForm}
                >
                  <textarea
                    placeholder="Ваш отзыв"
                    className={styles.reviewTextarea}
                    value={reviewValue}
                    onChange={(e) => setReviewValue(e.target.value)}
                  />
                  <Button
                    type="submit"
                    className={styles.send}
                    red
                    fontSize={12}
                  >
                    Отправить
                  </Button>
                </form>
              )
            ) : (
              <p className={styles.reviewAuthNotice}>
                <span onClick={() => setOpenLoginModal(true)}>Войдите</span>{" "}
                чтобы оставить отзыв
              </p>
            )}

            <div className={styles.reviewList}>
              {comments?.slice(firstIndex, endIndex).map((comment, index) => (
                <div
                  key={comment.id}
                  className={styles.reviewCard}
                  data-aos="fade-up"
                  data-aos-delay={index * 100}
                >
                  <span className={styles.reviewAuthor}>
                    {comment.user.firstName}
                  </span>

                  <p className={styles.reviewText}>{comment.review}</p>
                </div>
              ))}
            </div>
            <Pagination
              currentPage={currentPage}
              setCurrentPage={setCurrentPage}
              totalPages={totalPages}
            />
          </section>
        </>
      )}
    </section>
  );
}

export default SingleProduct;
