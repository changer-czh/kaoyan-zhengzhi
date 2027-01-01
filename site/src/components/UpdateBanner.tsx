interface UpdateBannerProps {
  visible: boolean;
  onRefresh: () => void;
}

export function UpdateBanner({ visible, onRefresh }: UpdateBannerProps) {
  if (!visible) return null;
  return (
    <div className="update-banner" role="status">
      <span>已同步电脑端最新资料</span>
      <button type="button" className="update-banner-btn" onClick={onRefresh}>
        点击刷新
      </button>
    </div>
  );
}
