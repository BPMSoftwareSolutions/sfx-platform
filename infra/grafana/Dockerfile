FROM grafana/grafana@sha256:dbbc38ea21103cefb50396340cd88afec779c7e070b0a7bf5a75b4ce46651d3f
COPY generated/datasources.yaml /etc/grafana/provisioning/datasources/sidefx.yaml
COPY generated/dashboards.yaml /etc/grafana/provisioning/dashboards/sidefx.yaml
COPY generated/staging.json /opt/sidefx-dashboards/staging.json
COPY generated/history.json /opt/sidefx-dashboards/history.json
ENV GF_PATHS_DATA=/home/grafana \
    GF_PATHS_LOGS=/home/LogFiles/grafana \
    GF_AZURE_MANAGED_IDENTITY_ENABLED=true \
    GF_ANALYTICS_REPORTING_ENABLED=false \
    GF_ANALYTICS_CHECK_FOR_UPDATES=false \
    GF_UNIFIED_ALERTING_ENABLED=false \
    GF_PLUGINS_PREINSTALL_DISABLED=true \
    GF_DATABASE_WAL=false \
    GOMEMLIMIT=384MiB
