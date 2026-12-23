resource "google_monitoring_notification_channel" "email" {
  display_name = "${var.service_name} 障害通知"
  type         = "email"
  labels       = { email_address = var.alert_email }
  depends_on   = [google_project_service.required]
}

# /up はDBへの接続も確かめるため、Cloud RunとCloud SQLの両方の停止を検知できる
resource "google_monitoring_uptime_check_config" "app" {
  display_name = "${var.service_name} /up"
  period       = "300s"
  # scale-to-zeroからの起動（起動プローブは10秒後から）を停止と誤判定しないよう、上限まで待つ
  timeout = "60s"

  http_check {
    path         = "/up"
    port         = 443
    use_ssl      = true
    validate_ssl = true
  }

  monitored_resource {
    type = "uptime_url"
    labels = {
      project_id = var.project_id
      host       = trimprefix(google_cloud_run_v2_service.app.uri, "https://")
    }
  }

  depends_on = [google_project_service.required]
}

resource "google_monitoring_alert_policy" "uptime" {
  display_name          = "${var.service_name} 停止"
  combiner              = "OR"
  severity              = "CRITICAL"
  notification_channels = [google_monitoring_notification_channel.email.id]

  conditions {
    display_name = "2か所以上から /up に失敗"
    condition_threshold {
      filter = join(" AND ", [
        "metric.type = \"monitoring.googleapis.com/uptime_check/check_passed\"",
        "metric.labels.check_id = \"${google_monitoring_uptime_check_config.app.uptime_check_id}\"",
        "resource.type = \"uptime_url\"",
      ])
      comparison      = "COMPARISON_GT"
      threshold_value = 1
      duration        = "60s"
      aggregations {
        alignment_period     = "1200s"
        per_series_aligner   = "ALIGN_NEXT_OLDER"
        cross_series_reducer = "REDUCE_COUNT_FALSE"
        group_by_fields      = ["resource.label.project_id", "resource.label.host"]
      }
    }
  }

  documentation {
    mime_type = "text/markdown"
    content   = "`/up` が応答していません。503ならCloud SQL、それ以外はCloud Runのログと直近のデプロイを確認してください。"
  }
}

resource "google_monitoring_alert_policy" "server_errors" {
  display_name          = "${var.service_name} 5xxエラー"
  combiner              = "OR"
  severity              = "ERROR"
  notification_channels = [google_monitoring_notification_channel.email.id]

  conditions {
    display_name = "5分間に5xxが3件以上"
    condition_threshold {
      filter = join(" AND ", [
        "metric.type = \"run.googleapis.com/request_count\"",
        "metric.labels.response_code_class = \"5xx\"",
        "resource.type = \"cloud_run_revision\"",
        "resource.labels.service_name = \"${google_cloud_run_v2_service.app.name}\"",
      ])
      comparison      = "COMPARISON_GT"
      threshold_value = 2
      duration        = "0s"
      aggregations {
        alignment_period     = "300s"
        per_series_aligner   = "ALIGN_DELTA"
        cross_series_reducer = "REDUCE_SUM"
      }
    }
  }

  # 5xxが止むとデータ自体が途切れる。既定（7日）のままだとその間の再発が通知されない
  alert_strategy { auto_close = "1800s" }

  documentation {
    mime_type = "text/markdown"
    content   = "Cloud Runのログを `httpRequest.status>=500` で絞り込み、原因を確認してください。"
  }

  depends_on = [google_project_service.required]
}
