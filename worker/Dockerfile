# DROIDFORGE Isolated Android Build Worker
# Deploy to Cloud Run, Fly.io, Railway, Render, or any Docker host.
# Exposes GET /health and POST /build on PORT (default 8080).
FROM eclipse-temurin:17-jdk-jammy

ENV ANDROID_SDK_ROOT=/opt/android-sdk
ENV ANDROID_HOME=/opt/android-sdk
ENV GRADLE_HOME=/opt/gradle
ENV PATH="${PATH}:${ANDROID_SDK_ROOT}/cmdline-tools/latest/bin:${ANDROID_SDK_ROOT}/platform-tools:${GRADLE_HOME}/bin"

RUN apt-get update && apt-get install -y --no-install-recommends \
    curl unzip git ca-certificates nodejs npm \
    && rm -rf /var/lib/apt/lists/*

# Install Android Command-Line Tools & SDK 35
RUN mkdir -p "${ANDROID_SDK_ROOT}/cmdline-tools" \
    && curl -fsSL https://dl.google.com/android/repository/commandlinetools-linux-11076708_latest.zip -o /tmp/cmdline-tools.zip \
    && unzip -q /tmp/cmdline-tools.zip -d "${ANDROID_SDK_ROOT}/cmdline-tools" \
    && mv "${ANDROID_SDK_ROOT}/cmdline-tools/cmdline-tools" "${ANDROID_SDK_ROOT}/cmdline-tools/latest" \
    && rm /tmp/cmdline-tools.zip

RUN yes | sdkmanager --licenses > /dev/null \
    && sdkmanager "platform-tools" "platforms;android-35" "build-tools;35.0.0"

# Install Gradle 8.9
RUN curl -fsSL https://services.gradle.org/distributions/gradle-8.9-bin.zip -o /tmp/gradle.zip \
    && unzip -q /tmp/gradle.zip -d /opt \
    && mv /opt/gradle-8.9 "${GRADLE_HOME}" \
    && rm /tmp/gradle.zip

# Run worker service as unprivileged user
RUN useradd -m -s /bin/bash builder
WORKDIR /app
COPY --chown=builder:builder package.json server.mjs ./
RUN chown -R builder:builder /app && su -s /bin/bash builder -c "npm install --omit=dev"

USER builder
EXPOSE 8080
CMD ["node", "server.mjs"]
