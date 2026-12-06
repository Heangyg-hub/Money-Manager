import { useRef, useState } from "react";
import { useLanguage } from "@shared/context/LanguageContext";
import { resolveAvatarSrc } from "@shared/utils/resolveAvatarSrc";

export default function OnboardingWizard({
  user,
  onSaveProfile,
  onSaveSalary,
  onComplete,
  onSkip,
}) {
  const { isKhmer } = useLanguage();
  const [step, setStep] = useState(1);
  const [displayName, setDisplayName] = useState(
    user?.displayName || user?.username || "",
  );
  const [phoneNumber, setPhoneNumber] = useState(user?.phoneNumber || "");
  const [avatarUrl, setAvatarUrl] = useState(user?.avatarUrl || "");
  const [uploading, setUploading] = useState(false);

  const [currency, setCurrency] = useState("USD");
  const [payFrequency, setPayFrequency] = useState("monthly");
  const [salaryAmount, setSalaryAmount] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const fileInputRef = useRef(null);

  const handleAvatarUpload = async (file) => {
    if (!file || !file.type.startsWith("image/")) {
      setError(isKhmer ? "សូមជ្រើសរើសឯកសាររូបភាព។" : "Please choose an image file.");
      return;
    }
    setError("");
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("image", file);
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.imageUrl) {
        throw new Error(data?.message || "Upload failed");
      }
      setAvatarUrl(data.imageUrl);
    } catch (err) {
      setError(err.message || "Could not upload image.");
    } finally {
      setUploading(false);
    }
  };

  const handleNextStep = (e) => {
    e.preventDefault();
    setError("");
    if (!displayName.trim()) {
      setError(isKhmer ? "សូមបញ្ចូលឈ្មោះបង្ហាញ។" : "Please enter your display name.");
      return;
    }
    setStep(2);
  };

  const handleFinish = async (e) => {
    e.preventDefault();
    setError("");
    const amt = Number(salaryAmount);
    if (!Number.isFinite(amt) || amt <= 0) {
      setError(isKhmer ? "សូមបញ្ចូលចំនួនប្រាក់ខែត្រឹមត្រូវ។" : "Please enter a valid salary amount.");
      return;
    }
    setSaving(true);
    try {
      await onSaveProfile({
        displayName: displayName.trim(),
        phoneNumber: phoneNumber.trim(),
        avatarUrl,
      });
      await onSaveSalary({
        amount: amt,
        currency,
        symbol: currency === "KHR" ? "៛" : "$",
        payFrequency,
      });
      onComplete();
    } catch (err) {
      setError(err?.message || "Failed to complete setup.");
    } finally {
      setSaving(false);
    }
  };

  const parsedAmt = Number(salaryAmount) || 0;
  const sym = currency === "KHR" ? "៛" : "$";
  const fmtPreview = (n) =>
    `${Math.round(n).toLocaleString("en-US")} ${sym}`;

  return (
    <div className="onboard-overlay" role="dialog" aria-modal="true" aria-label="Account Setup">
      <div className="onboard-card">
        <div className="onboard-top">
          <div className="onboard-steps" aria-label="Setup progress">
            <span className={`onboard-step-dot ${step >= 1 ? "is-active" : ""}`} />
            <span className={`onboard-step-dot ${step >= 2 ? "is-active" : ""}`} />
          </div>
          <button type="button" className="onboard-skip-btn" onClick={onSkip} disabled={saving}>
            {isKhmer ? "រំលង" : "Skip"}
          </button>
        </div>

        <div className="onboard-head">
          <span className="onboard-badge">
            {step === 1
              ? isKhmer ? "ជំហាន ១ នៃ ២" : "Step 1 of 2"
              : isKhmer ? "ជំហាន ២ នៃ ២" : "Step 2 of 2"}
          </span>
          <h2 className="onboard-title">
            {step === 1
              ? isKhmer ? "បំពេញព័ត៌មានគណនី" : "Complete Your Profile"
              : isKhmer ? "កំណត់ប្រាក់ខែ & ថវិកា" : "Set Your Salary & Budget"}
          </h2>
          <p className="onboard-sub">
            {step === 1
              ? isKhmer
                ? "បន្ថែមឈ្មោះ លេខទូរស័ព្ទ និងរូបភាពរបស់អ្នក (ជាជម្រើស)។"
                : "Add your display name, phone number, and an optional profile photo."
              : isKhmer
                ? "ប្រព័ន្ធនឹងបែងចែកថវិកា ៥០/៣០/២០ ដោយស្វ័យប្រវត្តិ។"
                : "We will automatically organize your 50/30/20 budget envelopes."}
          </p>
        </div>

        {error && (
          <div className="login-error onboard-error" role="alert">
            {error}
          </div>
        )}

        {step === 1 ? (
          <form className="onboard-form" onSubmit={handleNextStep}>
            <div className="onboard-avatar-picker">
              <button
                type="button"
                className="onboard-avatar-btn"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploading}
                aria-label="Upload profile photo"
              >
                {avatarUrl ? (
                  <img
                    src={resolveAvatarSrc(avatarUrl)}
                    alt="Profile preview"
                    className="onboard-avatar-img"
                  />
                ) : (
                  <span className="onboard-avatar-placeholder">
                    {(displayName || user?.username || "U").slice(0, 1).toUpperCase()}
                  </span>
                )}
                <span className="onboard-avatar-cam" aria-hidden="true">
                  {uploading ? "…" : "📷"}
                </span>
              </button>
              <span className="onboard-avatar-hint">
                {isKhmer ? "រូបភាពប្រវត្តិរូប (ជាជម្រើស)" : "Profile photo (optional)"}
              </span>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                style={{ display: "none" }}
                onChange={(e) => handleAvatarUpload(e.target.files?.[0])}
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="onboard-name">
                {isKhmer ? "ឈ្មោះបង្ហាញ" : "Display Name"}
              </label>
              <input
                id="onboard-name"
                type="text"
                className="form-input"
                placeholder={isKhmer ? "បញ្ចូលឈ្មោះរបស់អ្នក" : "Enter your name"}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="onboard-phone">
                {isKhmer ? "លេខទូរស័ព្ទ" : "Phone Number"}
              </label>
              <input
                id="onboard-phone"
                type="tel"
                className="form-input"
                placeholder="012 345 678"
                value={phoneNumber}
                onChange={(e) => setPhoneNumber(e.target.value)}
              />
            </div>

            <button type="submit" className="btn-add-expense" disabled={uploading}>
              {isKhmer ? "បន្តទៅជំហានបន្ទាប់ ›" : "Continue ›"}
            </button>
          </form>
        ) : (
          <form className="onboard-form" onSubmit={handleFinish}>
            <div className="form-group">
              <label className="form-label">
                {isKhmer ? "រូបិយប័ណ្ណ" : "Currency"}
              </label>
              <div className="onboard-pill-row">
                {["USD", "KHR"].map((ccy) => (
                  <button
                    key={ccy}
                    type="button"
                    className={`onboard-pill-btn ${currency === ccy ? "is-active" : ""}`}
                    onClick={() => setCurrency(ccy)}
                  >
                    {ccy === "USD" ? "$ USD" : "៛ KHR"}
                  </button>
                ))}
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">
                {isKhmer ? "របៀបបើកប្រាក់ខែ" : "Pay Schedule"}
              </label>
              <div className="onboard-pill-row">
                <button
                  type="button"
                  className={`onboard-pill-btn ${payFrequency === "monthly" ? "is-active" : ""}`}
                  onClick={() => setPayFrequency("monthly")}
                >
                  {isKhmer ? "ប្រចាំខែ (Monthly)" : "Monthly"}
                </button>
                <button
                  type="button"
                  className={`onboard-pill-btn ${payFrequency === "bimonthly" ? "is-active" : ""}`}
                  onClick={() => setPayFrequency("bimonthly")}
                >
                  {isKhmer ? "២ ដងក្នុង១ខែ (A & B)" : "Bi-Monthly (A & B)"}
                </button>
              </div>
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="onboard-salary">
                {isKhmer ? `ប្រាក់ខែ (${sym})` : `Monthly Salary (${sym})`}
              </label>
              <input
                id="onboard-salary"
                type="number"
                min="1"
                step="any"
                inputMode="decimal"
                className="form-input"
                placeholder={currency === "KHR" ? "2000000" : "500"}
                value={salaryAmount}
                onChange={(e) => setSalaryAmount(e.target.value)}
                required
              />
            </div>

            {parsedAmt > 0 && (
              <div className="onboard-split-preview">
                <div className="onboard-split-item">
                  <span>{isKhmer ? "ចាំបាច់ ៥០%" : "Needs 50%"}</span>
                  <strong>{fmtPreview(parsedAmt * 0.5)}</strong>
                </div>
                <div className="onboard-split-item">
                  <span>{isKhmer ? "ចំណង់ ៣០%" : "Wants 30%"}</span>
                  <strong>{fmtPreview(parsedAmt * 0.3)}</strong>
                </div>
                <div className="onboard-split-item">
                  <span>{isKhmer ? "សន្សំ ២០%" : "Savings 20%"}</span>
                  <strong>{fmtPreview(parsedAmt * 0.2)}</strong>
                </div>
              </div>
            )}

            <div className="onboard-actions-row">
              <button
                type="button"
                className="onboard-back-btn"
                onClick={() => setStep(1)}
                disabled={saving}
              >
                {isKhmer ? "‹ ត្រឡប់" : "‹ Back"}
              </button>
              <button
                type="submit"
                className="btn-add-expense"
                disabled={saving || parsedAmt <= 0}
                style={{ opacity: saving || parsedAmt <= 0 ? 0.55 : 1 }}
              >
                {saving
                  ? isKhmer ? "កំពុងរក្សាទុក…" : "Saving…"
                  : isKhmer ? "ចាប់ផ្តើមប្រើប្រាស់ ✓" : "Complete Setup ✓"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
