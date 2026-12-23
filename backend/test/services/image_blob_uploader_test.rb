require "test_helper"

class ImageBlobUploaderTest < ActiveSupport::TestCase
  include ApiAuthHelper

  test "DBに保存された写真は残し、保存されなかった写真だけを消す" do
    uploader = ImageBlobUploader.new
    saved = uploader.upload(DataUrlImage.decode(png_data_url))
    orphan = uploader.upload(DataUrlImage.decode(png_data_url))
    saved.save!

    uploader.discard_orphans

    assert saved.service.exist?(saved.key)
    assert_not orphan.service.exist?(orphan.key)
  end

  test "後始末の失敗はログに残して握る" do
    uploader = ImageBlobUploader.new
    blob = uploader.upload(DataUrlImage.decode(png_data_url))
    blob.define_singleton_method(:delete) { raise IOError, "接続できません" }

    messages = capture_rails_logger_errors { uploader.discard_orphans }

    assert_includes messages, "保存されなかった写真の削除に失敗しました: IOError: 接続できません"
  end
end
