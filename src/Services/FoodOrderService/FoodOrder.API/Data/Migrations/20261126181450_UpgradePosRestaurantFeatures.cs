using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace FoodOrder.API.Data.Migrations
{
    /// <inheritdoc />
    public partial class UpgradePosRestaurantFeatures : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "CancelReason",
                table: "PosOrders",
                type: "nvarchar(200)",
                maxLength: 200,
                nullable: true);

            migrationBuilder.AddColumn<decimal>(
                name: "DiscountAmount",
                table: "PosOrders",
                type: "decimal(18,2)",
                precision: 18,
                scale: 2,
                nullable: false,
                defaultValue: 0m);

            migrationBuilder.AddColumn<string>(
                name: "GuestName",
                table: "PosOrders",
                type: "nvarchar(100)",
                maxLength: 100,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "Note",
                table: "PosOrders",
                type: "nvarchar(300)",
                maxLength: 300,
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "Status",
                table: "PosOrders",
                type: "int",
                nullable: false,
                defaultValue: 4);

            migrationBuilder.AddColumn<decimal>(
                name: "SubTotal",
                table: "PosOrders",
                type: "decimal(18,2)",
                precision: 18,
                scale: 2,
                nullable: false,
                defaultValue: 0m);

            migrationBuilder.AddColumn<string>(
                name: "TableNumber",
                table: "PosOrders",
                type: "nvarchar(40)",
                maxLength: 40,
                nullable: true);

            migrationBuilder.AddColumn<DateTime>(
                name: "UpdatedAt",
                table: "PosOrders",
                type: "datetime2",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "Category",
                table: "MenuItems",
                type: "nvarchar(50)",
                maxLength: 50,
                nullable: false,
                defaultValue: "Món chính");

            migrationBuilder.AddColumn<string>(
                name: "Description",
                table: "MenuItems",
                type: "nvarchar(300)",
                maxLength: 300,
                nullable: true);

            migrationBuilder.CreateIndex(
                name: "IX_PosOrders_CreatedAt",
                table: "PosOrders",
                column: "CreatedAt");

            migrationBuilder.Sql("UPDATE PosOrders SET SubTotal = TotalAmount WHERE SubTotal = 0;");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_PosOrders_CreatedAt",
                table: "PosOrders");

            migrationBuilder.DropColumn(
                name: "CancelReason",
                table: "PosOrders");

            migrationBuilder.DropColumn(
                name: "DiscountAmount",
                table: "PosOrders");

            migrationBuilder.DropColumn(
                name: "GuestName",
                table: "PosOrders");

            migrationBuilder.DropColumn(
                name: "Note",
                table: "PosOrders");

            migrationBuilder.DropColumn(
                name: "Status",
                table: "PosOrders");

            migrationBuilder.DropColumn(
                name: "SubTotal",
                table: "PosOrders");

            migrationBuilder.DropColumn(
                name: "TableNumber",
                table: "PosOrders");

            migrationBuilder.DropColumn(
                name: "UpdatedAt",
                table: "PosOrders");

            migrationBuilder.DropColumn(
                name: "Category",
                table: "MenuItems");

            migrationBuilder.DropColumn(
                name: "Description",
                table: "MenuItems");
        }
    }
}
