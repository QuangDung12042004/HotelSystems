FROM mcr.microsoft.com/dotnet/sdk:8.0 AS build
WORKDIR /src

COPY ["Services/FoodOrderService/FoodOrder.API/FoodOrder.API.csproj", "Services/FoodOrderService/FoodOrder.API/"]

RUN dotnet restore "Services/FoodOrderService/FoodOrder.API/FoodOrder.API.csproj"

COPY Services/FoodOrderService/ Services/FoodOrderService/
RUN dotnet publish "Services/FoodOrderService/FoodOrder.API/FoodOrder.API.csproj" -c Release -o /app/publish /p:UseAppHost=false

FROM mcr.microsoft.com/dotnet/aspnet:8.0 AS final
WORKDIR /app

COPY --from=build /app/publish .

ENV ASPNETCORE_URLS=http://+:8080
EXPOSE 8080
USER app

ENTRYPOINT ["dotnet", "FoodOrder.API.dll"]
