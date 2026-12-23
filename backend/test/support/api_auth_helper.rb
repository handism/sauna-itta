module ApiAuthHelper
  ALLOWED_EMAIL = "owner@example.com".freeze
  # 1x1のPNG（Marcelのマジックバイト判定を通す最小データ）
  PNG_BASE64 = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=".freeze

  def self.included(base)
    base.setup do
      # rate_limit の回数はプロセス内のメモリストアに残るため、テストごとに数え直す
      Api::V1::BaseController::RATE_LIMIT_STORE.clear
      @original_allowed_email = ENV["ALLOWED_GOOGLE_EMAIL"]
      ENV["ALLOWED_GOOGLE_EMAIL"] = ALLOWED_EMAIL
      OmniAuth.config.test_mode = true
      OmniAuth.config.mock_auth[:google_oauth2] = google_auth_hash
    end

    base.teardown do
      ENV["ALLOWED_GOOGLE_EMAIL"] = @original_allowed_email
      OmniAuth.config.mock_auth[:google_oauth2] = nil
      OmniAuth.config.test_mode = false
    end
  end

  # email_verified は本物のGoogle応答と同じく extra.raw_info に置く（nil を渡すと欠落を再現できる）
  def google_auth_hash(uid: "owner-subject", email: ALLOWED_EMAIL, email_verified: true)
    OmniAuth::AuthHash.new(
      provider: "google_oauth2",
      uid: uid,
      info: { email: email },
      extra: { raw_info: { email_verified: email_verified } }
    )
  end

  # ログインしてCSRFトークンを返す
  def sign_in
    get "/auth/google_oauth2/callback"
    assert_response :redirect
    get "/api/v1/session"
    response.parsed_body.fetch("csrfToken")
  end

  def csrf_header(token)
    { "X-CSRF-Token" => token }
  end

  def png_data_url
    "data:image/png;base64,#{PNG_BASE64}"
  end

  # ストレージへの on_call 回目の送信を、書き込んだ後に失敗させる（応答だけが失われた場合も再現する）。
  # 送ろうとしたキーの配列を返す
  def with_failing_image_upload(on_call: 1)
    keys = []
    service = ActiveStorage::Blob.service
    original_upload = service.method(:upload)
    service.define_singleton_method(:upload) do |key, io, **options|
      keys << key
      original_upload.call(key, io, **options)
      raise IOError, "ストレージに接続できません" if keys.size == on_call
    end
    yield
    keys
  ensure
    service.singleton_class.remove_method(:upload)
  end

  def valid_attributes
    {
      name: "北欧",
      lat: 35.71,
      lng: 139.77,
      area: "東京都",
      status: "visited",
      tags: [ "外気浴" ],
      date: "2026-08-02",
      comment: "最高",
      rating: 5,
      image: nil,
      appendHistory: false
    }
  end
end
