
sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/model/json/JSONModel",
    "sap/ui/model/Filter",
    "sap/ui/model/FilterOperator",
    "sap/m/MessageBox"
], function (Controller, JSONModel, Filter, FilterOperator, MessageBox) {
    "use strict";

    return Controller.extend("naxverity.controller.usrdebaccsrep", {

        // Initialize
       onInit: function () {

            var oSodModel = this.getOwnerComponent().getModel("sodModel");

            if (!oSodModel) {
                MessageBox.error("SOD OData model not found.");
                return;
            }

            // Set OData model as default model for the view
            this.getView().setModel(oSodModel);

            // Load chart and KPI data
            this._loadDebuggerUserTypeChart();
            this._loadDebuggerDistributionData();
            this._loadDebuggerKpiData();

            // Bind SmartTable after metadata is loaded
            oSodModel.metadataLoaded().then(function () {

                var oSmartTable = this.byId("debuggerSmartTable");

                if (oSmartTable) {
                    console.log("SmartTable metadata loaded");
                    oSmartTable.rebindTable();
                }

            }.bind(this));
        },

        // Set Busy State for Individual Controls
        _setBusy: function (sControlId, bBusy) {
            var oControl = this.byId(sControlId);

            if (oControl) {
                oControl.setBusy(bBusy);
            }
        },

        // Get OData Model
        _getSodModel: function () {
            var oModel = this.getOwnerComponent().getModel("sodModel");

            if (!oModel) {
                MessageBox.error("OData model 'sodModel' not found.");
                return null;
            }

            return oModel;
        },

        // Load User Type Chart Data
        _loadDebuggerUserTypeChart: function () {

            var oModel = this._getSodModel();

            if (!oModel) {
                return;
            }

            this._setBusy("riskCategoryChart", true);

            var aFilters = [
                new Filter("CompanyCode", FilterOperator.EQ, "*"),
                new Filter("ObjectType", FilterOperator.EQ, "*"),
                new Filter("DateFrom", FilterOperator.EQ, "*"),
                new Filter("DateTo", FilterOperator.EQ, "*")
            ];

            oModel.read("/USERTYP_DEBUG_USER_CNTSet", {

                filters: aFilters,

                success: function (oData) {

                    var aItems = (oData.results || []).map(function (oItem) {
                        return {
                            RiskCategory: oItem.Usertype,
                            Users: Number(oItem.Usercount) || 0
                        };
                    });

                    this.getView().setModel(
                        new JSONModel({
                            items: aItems
                        }),
                        "debuggerRiskModel"
                    );

                    this._configureUserTypeChart();

                    this._setBusy("riskCategoryChart", false);

                }.bind(this),

                error: function (oError) {

                    console.error("Debugger User Type Error:", oError);

                    this._setBusy("riskCategoryChart", false);

                    MessageBox.error("Unable to load debugger user type data.");

                }.bind(this)

            });
        },

        // Configure User Type Chart
        _configureUserTypeChart: function () {

            var oVizFrame = this.byId("riskCategoryChart");

            if (!oVizFrame) {
                return;
            }

            oVizFrame.setVizProperties({
                title: {
                    visible: false
                },
                legend: {
                    visible: false,
                    position: "right"
                },
                plotArea: {
                    dataLabel: {
                        visible: true,
                        type: "value"
                    }
                }
            });
        },

        // Load Debugger Distribution Data
        _loadDebuggerDistributionData: function () {

            var oModel = this._getSodModel();

            if (!oModel) {
                return;
            }

            this._setBusy("debuggerDistributionChart", true);

            oModel.read("/DebugUserSummarySet", {

                success: function (oData) {

                    var aItems = (oData.results || []).map(function (oItem) {
                        return {
                            CategoryText: oItem.CategoryText,
                            UserCount: Number(oItem.UserCount) || 0
                        };
                    });

                    this.getView().setModel(
                        new JSONModel({
                            items: aItems
                        }),
                        "debuggerDistributionModel"
                    );

                    this._configureDebuggerDistributionChart();

                    this._setBusy("debuggerDistributionChart", false);

                }.bind(this),

                error: function (oError) {

                    console.error("Debugger Distribution Error:", oError);

                    this._setBusy("debuggerDistributionChart", false);

                    MessageBox.error("Unable to load debugger distribution data.");

                }.bind(this)

            });
        },

        // Configure Distribution Chart
        _configureDebuggerDistributionChart: function () {

            var oVizFrame = this.byId("debuggerDistributionChart");

            if (!oVizFrame) {
                return;
            }

            oVizFrame.setVizProperties({
                title: {
                    visible: false
                },
                legend: {
                    visible: true,
                    position: "right"
                },
                plotArea: {
                    dataLabel: {
                        visible: true,
                        type: "value"
                    }
                }
            });
        },

        // Load KPI Data
        _loadDebuggerKpiData: function () {

            var oModel = this._getSodModel();

            if (!oModel) {
                return;
            }

            // Show individual busy indicators for all KPI tiles
            var aKpiTileIds = [
                "totalUsersTile",
                "withDebugUsersTile",
                "withoutDebugUsersTile",
                "otherDebugUsersTile"
            ];

            aKpiTileIds.forEach(function (sId) {
                this._setBusy(sId, true);
            }.bind(this));

            oModel.read("/DebugUserSummarySet", {

                success: function (oData) {

                    var aResults = oData.results || [];

                    var oKpiData = {
                        TotalUsers: 0,
                        WithDebugUsers: 0,
                        WithoutDebugUsers: 0,
                        OtherDebugUsers: 0
                    };

                    aResults.forEach(function (oItem) {

                        var iCount = Number(oItem.UserCount) || 0;

                        // Calculate total users
                        oKpiData.TotalUsers += iCount;

                        // Calculate category-wise users
                        switch (oItem.Category) {

                            case "WITH_DEBUG":
                                oKpiData.WithDebugUsers = iCount;
                                break;

                            case "WITHOUT_DEBUG":
                                oKpiData.WithoutDebugUsers = iCount;
                                break;

                            case "OTHER_DEBUG":
                                oKpiData.OtherDebugUsers = iCount;
                                break;
                        }

                    });

                    this.getView().setModel(
                        new JSONModel(oKpiData),
                        "debuggerKpiModel"
                    );

                    // Hide individual KPI busy indicators
                    aKpiTileIds.forEach(function (sId) {
                        this._setBusy(sId, false);
                    }.bind(this));

                }.bind(this),

                error: function (oError) {

                    console.error("Debugger KPI Error:", oError);

                    // Hide individual KPI busy indicators
                    aKpiTileIds.forEach(function (sId) {
                        this._setBusy(sId, false);
                    }.bind(this));

                    MessageBox.error("Unable to load debugger KPI data.");

                }.bind(this)

            });
        },
        onSmartTableInit: function (oEvent) {

            var oSmartTable = oEvent.getSource();

            var oTable = oSmartTable.getTable();

            if (oTable) {
                oTable.setSelectionMode("Multi");
            }

        },

        onBeforeRebindTable: function (oEvent) {

            var oBindingParams = oEvent.getParameter("bindingParams");

            console.log("SmartTable binding parameters:", oBindingParams);

        },
        onWithDebugTilePress:function(){
            this.getOwnerComponent().getRouter().navTo("withDebugDetRep",{
                Category:"WITH_DEBUG"
            })
        },
        onWithoutDebugPress:function(){
            this.getOwnerComponent().getRouter().navTo("withDebugDetRep",{
                Category:"WITHOUT_DEBUG"
            })
        },
        onPressWithDebInLocPress:function(){
            this.getOwnerComponent().getRouter().navTo("withDebugDetRep",{
                Category:"OTHER_DEBUG"
            })
        },
        OnDebuggerchartSelected: function (oEvent) {

            var aSelectedData = oEvent.getParameter("data");

            if (!aSelectedData || !aSelectedData.length) {
                return;
            }

            // Get selected slice information
            var oSelectedData = aSelectedData[0].data;

            var sCategory = oSelectedData.Category;

            console.log("Selected Debugger Category:", sCategory);

            if (!sCategory) {
                MessageBox.warning("Unable to identify the selected category.");
                return;
            }

            // Navigate to detail report with selected category
            this.getOwnerComponent().getRouter().navTo("withDebugDetRep", {
                Category: sCategory
            });
        },
        onUserByuserTypeChart: function (oEvent) {
            var aSelectedData = oEvent.getParameter("data");

            if (!aSelectedData || !aSelectedData.length) {
                return;
            }

            // Get selected RiskCategory from chart
            var oSelectedData = aSelectedData[0].data;
            var sUserType = oSelectedData.Category;

            if (!sUserType) {
                return;
            }

            console.log("Selected User Type:", sUserType);

            // Navigate and pass selected UserType
            this.getOwnerComponent().getRouter().navTo("userByUserTypeRepDet", {
                UserType: sUserType
            });
        }
    });
});
