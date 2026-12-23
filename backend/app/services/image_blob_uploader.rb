# 写真を、DBのコミットより前にストレージへ送る。
#
# Active Storage へ data URL を復号した Hash のまま attach すると、送信は after_commit で行われる。
# そこで失敗すると「写真を失った記録」がDBに確定し、インポートは再実行しても取り込み済みとして
# スキップされ、新規登録はやり直すと二重になる。先に送って送信済みの Blob を attach すれば
# （Blob の attach は after_commit で何も送らない）、失敗をトランザクションごと取り消せる。
#
# 送った後にDBの変更が取り消された写真は、discard_orphans でストレージから消す。
class ImageBlobUploader
  # ストレージへ送れなかった。入力の誤り (DataUrlImage::InvalidImage) とは分け、再試行を案内する
  class UploadFailed < StandardError; end

  def initialize
    @blobs = []
  end

  # @param attachable [Hash] DataUrlImage.decode の戻り値
  # @return [ActiveStorage::Blob] 送信済みで未保存の Blob（attach した記録と一緒に保存される）
  def upload(attachable)
    blob = ActiveStorage::Blob.build_after_unfurling(**attachable)
    # 応答だけが失われて実際には保存されている場合もあるため、送る前に後始末の対象へ入れる
    @blobs << blob
    send_to_storage(blob, attachable.fetch(:io))
    blob
  end

  # DBに残らなかった写真をストレージから消す。必ずトランザクションが終わってから呼ぶこと。
  # 例外の有無ではなくDBの行で判定する（コミット後の処理で例外になった写真や、
  # 取り込みで1件だけセーブポイントまで戻した写真を取り違えないため）。
  # 後始末の失敗で元の応答を変えないよう、ログに残して握る。
  def discard_orphans
    return if @blobs.empty?

    saved_keys = ActiveStorage::Blob.where(key: @blobs.map(&:key)).pluck(:key)
    @blobs.reject { |blob| saved_keys.include?(blob.key) }.each { |blob| discard(blob) }
  rescue StandardError => error
    log_discard_failure(error)
  ensure
    @blobs = []
  end

  private

  def send_to_storage(blob, io)
    blob.upload_without_unfurling(io)
  rescue StandardError => error
    Rails.logger.error("写真のアップロードに失敗しました: #{error.class}: #{error.message}")
    raise UploadFailed, "写真を保存できなかったため、変更を取り消しました。少し待ってからもう一度お試しください。"
  end

  def discard(blob)
    blob.delete
  rescue StandardError => error
    log_discard_failure(error)
  end

  def log_discard_failure(error)
    Rails.logger.error("保存されなかった写真の削除に失敗しました: #{error.class}: #{error.message}")
  end
end
