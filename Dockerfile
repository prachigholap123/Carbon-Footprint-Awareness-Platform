FROM nginx:alpine

# Copy the static web files to Nginx's default public directory
COPY index.html /usr/share/nginx/html/
COPY styles.css /usr/share/nginx/html/
COPY app.js /usr/share/nginx/html/

# Expose port 80 to receive requests
EXPOSE 80

# Start Nginx
CMD ["nginx", "-g", "daemon off;"]
