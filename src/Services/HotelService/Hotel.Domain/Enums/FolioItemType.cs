namespace Hotel.Domain.Enums
{
    public enum FolioItemType
    {
        RoomCharge = 1, //tien phong
        PosCharge = 2, //nha hang
        Minibar = 3,//giai ui
        EarlyCheckIn = 4,//phu thu nhan phong som
        LateCheckOut = 5,//phu thu tra phong muon
        Discount = 6,//giam gia
        Tax = 7,//thue vat
        Adjustment = 8,//dieu chinh tang giam gia khi pos huy mon hoac le tan dieu chinh sai lech

    }
}
