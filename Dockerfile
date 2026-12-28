FROM eclipse-temurin:21-jre-alpine
WORKDIR /app
RUN mkdir -p uploads/reports
COPY target/meditrack-0.0.1-SNAPSHOT.jar app.jar
EXPOSE 8081
ENTRYPOINT ["java", "-jar", "app.jar"]
