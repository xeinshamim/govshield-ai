{{- define "govshield.name" -}}
{{- default .Chart.Name .Values.nameOverride | trunc 63 | trimSuffix "-" -}}
{{- end -}}

{{- define "govshield.labels" -}}
app.kubernetes.io/part-of: govshield-platform
app.kubernetes.io/managed-by: {{ .Release.Service }}
helm.sh/chart: {{ printf "%s-%s" .Chart.Name .Chart.Version | replace "+" "_" }}
app.kubernetes.io/version: {{ .Chart.AppVersion | quote }}
govshield.ai/deployment-profile: {{ .Values.deploymentProfile | quote }}
{{- end -}}

{{- define "govshield.image" -}}
{{- $registry := .global.imageRegistry | default "" -}}
{{- if .image.digest -}}
{{- printf "%s%s@%s" $registry .image.repository .image.digest -}}
{{- else if .global.imageTag -}}
{{- printf "%s%s:%s" $registry .image.repository .global.imageTag -}}
{{- else -}}
{{- printf "%s%s:%s" $registry .image.repository .image.tag -}}
{{- end -}}
{{- end -}}
