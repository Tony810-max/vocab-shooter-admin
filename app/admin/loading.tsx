// Khung chờ (skeleton) khi chuyển trang trong khu vực /admin: hiện ngay
// các khối mờ thay vì trang trắng trong lúc server lấy dữ liệu.
export default function AdminLoading() {
  return (
    <>
      <div className="page-head">
        <div className="skeleton skeleton-title" />
        <div className="skeleton skeleton-line" />
      </div>
      <div className="stat-grid" aria-hidden="true">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="skeleton skeleton-card" />
        ))}
      </div>
      <div className="chart-grid" aria-hidden="true">
        <div className="skeleton skeleton-chart" />
        <div className="skeleton skeleton-chart" />
      </div>
    </>
  );
}
