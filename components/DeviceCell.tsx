// Ô thiết bị trong bảng phiên/người chơi: chỉ hiện icon gọn (📱/💻),
// bấm vào mới mở popup chi tiết máy (theo yêu cầu: chi tiết chỉ hiện
// khi click). Phiên cũ chưa có dữ liệu hiện "—".
"use client";

import { useState } from "react";
import type { DeviceInfo } from "@/lib/types";

export function deviceIcon(device: DeviceInfo | null): string {
  if (!device) return "—";
  return device.type === "mobile" ? "📱" : "💻";
}

export function deviceShortLabel(device: DeviceInfo | null): string {
  if (!device) return "Chưa có dữ liệu thiết bị";
  return device.type === "mobile" ? "Mobile" : "Desktop";
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="device-detail-row">
      <span className="device-detail-label">{label}</span>
      <span className="device-detail-value">{value}</span>
    </div>
  );
}

export default function DeviceCell({
  device,
  context,
}: {
  device: DeviceInfo | null;
  /** Tên người chơi / phiên để popup rõ đang xem máy của ai. */
  context?: string;
}) {
  const [open, setOpen] = useState(false);
  if (!device) {
    return <span title="Phiên cũ chưa có dữ liệu thiết bị">—</span>;
  }
  const screen =
    device.screenW && device.screenH
      ? `${device.screenW}×${device.screenH}${device.dpr ? ` · DPR ${device.dpr}` : ""}`
      : "Không rõ";
  return (
    <>
      <button
        type="button"
        className="device-cell-btn"
        onClick={() => setOpen(true)}
        title={`Xem chi tiết thiết bị (${deviceShortLabel(device)})`}
        aria-label={`Xem chi tiết thiết bị ${deviceShortLabel(device)}`}
      >
        <span aria-hidden="true">{deviceIcon(device)}</span> {deviceShortLabel(device)}
      </button>
      {open ? (
        <div className="modal-overlay" role="presentation" onClick={() => setOpen(false)}>
          <div
            className="modal-card device-modal"
            role="dialog"
            aria-modal="true"
            aria-label="Chi tiết thiết bị"
            onClick={(e) => e.stopPropagation()}
          >
            <h2>
              {deviceIcon(device)} Thiết bị {deviceShortLabel(device)}
              {context ? ` — ${context}` : ""}
            </h2>
            <div className="device-detail">
              <Row
                label="Loại thiết bị"
                value={
                  device.type === "mobile"
                    ? "Điện thoại / máy tính bảng"
                    : "Máy tính (trình duyệt không phân biệt laptop hay PC để bàn)"
                }
              />
              <Row
                label="Model máy"
                value={
                  device.model
                    ? device.modelEstimate
                      ? `${device.model} (ước đoán theo màn hình)`
                      : device.model
                    : "Trình duyệt không báo"
                }
              />
              <Row
                label="Hệ điều hành"
                value={device.osVersion ? `${device.os} ${device.osVersion}` : device.os}
              />
              <Row
                label="Trình duyệt"
                value={
                  device.browserVersion
                    ? `${device.browser} ${device.browserVersion}`
                    : device.browser
                }
              />
              <Row label="Màn hình" value={screen} />
              <Row label="Cảm ứng" value={device.touch ? "Có" : "Không"} />
              <Row label="Ngôn ngữ" value={device.language ?? "Không rõ"} />
              <Row label="Múi giờ" value={device.timezone ?? "Không rõ"} />
            </div>
            <p className="device-ua-label">User-Agent gốc</p>
            <code className="device-ua">{device.ua}</code>
            <div className="modal-actions">
              <button type="button" className="btn" onClick={() => setOpen(false)}>
                Đóng
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
